using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

/// <summary>
/// Loads a compiled FMMascotMod .bundle directly via AssetBundle.LoadFromFile(),
/// audits its prefab, 16 Rig_* joints, materials, textures, and bounds, and either:
/// - Renders a 2x2 (1536x1536) 4-angle URP preview contact sheet PNG from CLI, or
/// - Spawns the bundled prefab into the Unity Scene View for interactive inspection.
/// </summary>
public static class FMMascotBundlePreviewer
{
    private static readonly string[] RequiredRigNodes = new[]
    {
        "Rig_Pelvis", "Rig_Torso", "Rig_Head",
        "Rig_Shoulder_L", "Rig_Elbow_L", "Rig_Hand_L",
        "Rig_Shoulder_R", "Rig_Elbow_R", "Rig_Hand_R",
        "Rig_Hip_L", "Rig_Knee_L", "Rig_Ankle_L",
        "Rig_Hip_R", "Rig_Knee_R", "Rig_Ankle_R",
        "Rig_Tail"
    };

    private static AssetBundle _activeInteractiveBundle;

    [MenuItem("Tools/FMMascotMod/Preview .bundle in Scene...")]
    public static void PreviewInSceneMenu()
    {
        string bundlePath = EditorUtility.OpenFilePanel("Select FMMascotMod .bundle", "", "bundle");
        if (string.IsNullOrEmpty(bundlePath)) return;

        // Clean any previous interactive preview
        var oldRoot = GameObject.Find("FMMascot_BundlePreview");
        if (oldRoot != null) UnityEngine.Object.DestroyImmediate(oldRoot);
        if (_activeInteractiveBundle != null)
        {
            _activeInteractiveBundle.Unload(true);
            _activeInteractiveBundle = null;
        }

        EnsureUrpReady();
        AssetBundle bundle = AssetBundle.LoadFromFile(bundlePath);
        if (bundle == null)
        {
            Debug.LogError($"[FMMascotPreview] Failed to load AssetBundle: {bundlePath}");
            return;
        }
        _activeInteractiveBundle = bundle;

        GameObject stage = BuildPreviewStage(bundle, bundlePath, out Bounds bounds, out bool auditOk);
        Selection.activeGameObject = stage;
        if (SceneView.lastActiveSceneView != null)
        {
            SceneView.lastActiveSceneView.Frame(bounds, false);
        }
        Debug.Log($"[FMMascotPreview] Loaded interactive preview (audit={(auditOk ? "PASS" : "WARN")}). Use 'Tools/FMMascotMod/Clear Bundle Preview' when done.");
    }

    [MenuItem("Tools/FMMascotMod/Clear Bundle Preview")]
    public static void ClearPreviewMenu()
    {
        var oldRoot = GameObject.Find("FMMascot_BundlePreview");
        if (oldRoot != null) UnityEngine.Object.DestroyImmediate(oldRoot);
        if (_activeInteractiveBundle != null)
        {
            _activeInteractiveBundle.Unload(true);
            _activeInteractiveBundle = null;
        }
    }

    public static void PreviewFromCLI()
    {
        string[] args = Environment.GetCommandLineArgs();
        string bundlePath = GetArg(args, "-bundlePath");
        string outPng = GetArg(args, "-outPng");

        if (string.IsNullOrEmpty(bundlePath) || !File.Exists(bundlePath))
        {
            Debug.LogError($"[FMMascotPreview] Missing or invalid -bundlePath: {bundlePath}");
            EditorApplication.Exit(1);
            return;
        }

        if (string.IsNullOrEmpty(outPng))
        {
            string dir = Path.GetDirectoryName(bundlePath);
            string stem = Path.GetFileNameWithoutExtension(bundlePath);
            outPng = Path.Combine(dir, $"{stem}_unity_preview.png");
        }

        AssetBundle bundle = null;
        try
        {
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            EnsureUrpReady();

            // Unload any lingering bundles before loading target
            AssetBundle.UnloadAllAssetBundles(true);
            bundle = AssetBundle.LoadFromFile(bundlePath);
            if (bundle == null)
                throw new Exception($"AssetBundle.LoadFromFile returned null for: {bundlePath}");

            GameObject stage = BuildPreviewStage(bundle, bundlePath, out Bounds bounds, out bool auditOk);
            RenderFourAngleContactSheet(bounds, outPng);

            UnityEngine.Object.DestroyImmediate(stage);
            bundle.Unload(true);
            bundle = null;

            Debug.Log($"[FMMascotPreview] Saved 4-angle URP preview -> '{outPng}' | Audit: {(auditOk ? "PASS" : "WARN")}");
            EditorApplication.Exit(auditOk ? 0 : 3);
        }
        catch (Exception ex)
        {
            Debug.LogError("[FMMascotPreview] FAILED: " + ex);
            if (bundle != null) bundle.Unload(true);
            EditorApplication.Exit(2);
        }
    }

    public static void PreviewBatchCLI()
    {
        string[] args = Environment.GetCommandLineArgs();
        string bundleDir = GetArg(args, "-bundleDir");
        string prefix = GetArg(args, "-prefix") ?? "dk_";
        if (string.IsNullOrEmpty(bundleDir) || !Directory.Exists(bundleDir))
        {
            Debug.LogError($"[FMMascotPreviewBatch] Missing or invalid -bundleDir: {bundleDir}");
            EditorApplication.Exit(1);
            return;
        }
        try
        {
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            EnsureUrpReady();
            string[] files = Directory.GetFiles(bundleDir, "*.bundle");
            Array.Sort(files, StringComparer.OrdinalIgnoreCase);

            int okCount = 0;
            int failCount = 0;
            foreach (string bp in files)
            {
                string stem = Path.GetFileNameWithoutExtension(bp);
                if (!string.IsNullOrEmpty(prefix) && !stem.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    continue;
                string outPng = Path.Combine(bundleDir, $"{stem}_unity_preview.png");
                AssetBundle.UnloadAllAssetBundles(true);
                AssetBundle b = AssetBundle.LoadFromFile(bp);
                if (b == null)
                {
                    Debug.LogError($"[FMMascotPreviewBatch] Failed to load: {bp}");
                    failCount++;
                    continue;
                }
                GameObject stage = BuildPreviewStage(b, bp, out Bounds bounds, out bool auditOk);
                RenderFourAngleContactSheet(bounds, outPng);
                UnityEngine.Object.DestroyImmediate(stage);
                b.Unload(true);
                if (auditOk) okCount++; else failCount++;
                Debug.Log($"[FMMascotPreviewBatch] {stem} -> {(auditOk ? "PASS" : "WARN")}");
            }
            Debug.Log($"[FMMascotPreviewBatch] COMPLETE: PASS={okCount} FAIL={failCount}");
            EditorApplication.Exit(failCount == 0 ? 0 : 3);
        }
        catch (Exception ex)
        {
            Debug.LogError("[FMMascotPreviewBatch] FAILED: " + ex);
            EditorApplication.Exit(2);
        }
    }

    private static GameObject BuildPreviewStage(AssetBundle bundle, string bundlePath, out Bounds bounds, out bool auditOk)
    {
        string[] assetNames = bundle.GetAllAssetNames();
        Debug.Log($"[FMMascotPreview] Bundle '{Path.GetFileName(bundlePath)}' contains {assetNames.Length} asset(s): {string.Join(", ", assetNames)}");

        GameObject prefab = null;
        string loadedName = "";
        foreach (string name in assetNames)
        {
            if (name.EndsWith(".prefab", StringComparison.OrdinalIgnoreCase))
            {
                prefab = bundle.LoadAsset<GameObject>(name);
                loadedName = name;
                break;
            }
        }
        if (prefab == null)
        {
            var allGos = bundle.LoadAllAssets<GameObject>();
            if (allGos != null && allGos.Length > 0)
            {
                prefab = allGos[0];
                loadedName = prefab.name;
            }
        }
        if (prefab == null)
            throw new Exception("No GameObject/Prefab found inside AssetBundle!");

        var stage = new GameObject("FMMascot_BundlePreview");

        // Studio pitch disk at exact Y = 0.000m (top surface at Y = 0.000m)
        var floor = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        floor.name = "Preview_PitchFloor";
        floor.transform.SetParent(stage.transform, false);
        floor.transform.position = new Vector3(0f, -0.02f, 0f);
        floor.transform.localScale = new Vector3(3.2f, 0.02f, 3.2f);
        Shader localUrpLit = GetLocalUrpLitShader();
        var floorMat = new Material(localUrpLit);
        floorMat.SetColor("_BaseColor", new Color(0.20f, 0.44f, 0.16f, 1f));
        floorMat.SetFloat("_Smoothness", 0.15f);
        floor.GetComponent<MeshRenderer>().sharedMaterial = floorMat;

        // Lighting (Matchday key sun + soft fill + rim light)
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(0.62f, 0.68f, 0.78f);
        RenderSettings.ambientEquatorColor = new Color(0.42f, 0.45f, 0.50f);
        RenderSettings.ambientGroundColor = new Color(0.22f, 0.28f, 0.20f);

        CreateDirLight(stage.transform, "KeyLight", new Vector3(35f, -145f, 0f), new Color(1.0f, 0.98f, 0.94f), 1.45f);
        CreateDirLight(stage.transform, "FillLight", new Vector3(25f, 40f, 0f), new Color(0.85f, 0.92f, 1.0f), 0.70f);
        CreateDirLight(stage.transform, "BackLight", new Vector3(28f, 15f, 0f), Color.white, 0.65f);

        // Instantiate bundled mascot prefab at (0, 0, 0)
        GameObject instance = UnityEngine.Object.Instantiate(prefab, Vector3.zero, Quaternion.identity, stage.transform);
        instance.name = prefab.name;

        // Audit Rig joints, Flag props, Shaders, Textures & Bounds
        var foundNodes = new HashSet<string>();
        var flagProps = new List<string>();
        foreach (var tr in instance.GetComponentsInChildren<Transform>(true))
        {
            foundNodes.Add(tr.name);
            if (tr.name.StartsWith("Prop_", StringComparison.OrdinalIgnoreCase) &&
                tr.name.IndexOf("flag", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                flagProps.Add(tr.name);
            }
        }

        var missingRig = new List<string>();
        foreach (string req in RequiredRigNodes)
        {
            if (!foundNodes.Contains(req)) missingRig.Add(req);
        }

        int meshRendererCount = 0;
        int matCount = 0;
        int badShaderCount = 0;
        int reboundForLinuxPreview = 0;
        int texturedMatCount = 0;

        bounds = new Bounds();
        bool hasBounds = false;

        foreach (var mr in instance.GetComponentsInChildren<MeshRenderer>(true))
        {
            meshRendererCount++;
            if (!hasBounds) { bounds = mr.bounds; hasBounds = true; }
            else bounds.Encapsulate(mr.bounds);

            var mats = mr.sharedMaterials;
            bool modified = false;
            for (int i = 0; i < mats.Length; i++)
            {
                var origMat = mats[i];
                if (origMat == null)
                {
                    badShaderCount++;
                    continue;
                }
                matCount++;
                string shName = origMat.shader != null ? origMat.shader.name : "NULL";
                bool isValidUrp = shName == "Universal Render Pipeline/Lit";
                if (!isValidUrp)
                {
                    Debug.LogWarning($"[FMMascotPreview] Unexpected shader on '{origMat.name}': '{shName}'");
                    badShaderCount++;
                    continue;
                }

                if (origMat.HasProperty("_BaseMap") && origMat.GetTexture("_BaseMap") != null)
                {
                    texturedMatCount++;
                }

                // Win64 bundles contain DX11 DXBC shader bytecode, which Linux Vulkan/OpenGL cannot execute directly
                // even when Unity reports shader.isSupported=true. Only when the bundle legitimately references
                // 'Universal Render Pipeline/Lit', bind Linux Editor's local URP/Lit shader on an in-memory clone
                // so we can visually inspect the exact bundled textures, colors, UVs & geometry.
                bool needsLinuxRebind = (!origMat.shader.isSupported) ||
                    (Application.platform == RuntimePlatform.LinuxEditor && origMat.shader != localUrpLit);
                if (needsLinuxRebind && localUrpLit != null)
                {
                    var clone = new Material(origMat);
                    clone.shader = localUrpLit;
                    // Preserve AlphaClip / Surface / Cull keywords cleanly
                    if (clone.HasProperty("_AlphaClip") && clone.GetFloat("_AlphaClip") > 0.5f)
                        clone.EnableKeyword("_ALPHATEST_ON");
                    if (clone.HasProperty("_Surface") && clone.GetFloat("_Surface") > 0.5f)
                        clone.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                    mats[i] = clone;
                    modified = true;
                    reboundForLinuxPreview++;
                }
            }
            if (modified) mr.sharedMaterials = mats;
        }

        if (!hasBounds) bounds = new Bounds(new Vector3(0, 1f, 0), new Vector3(1, 2, 1));

        bool groundOk = Mathf.Abs(bounds.min.y) < 0.005f;
        auditOk = (missingRig.Count == 0) && (badShaderCount == 0) && groundOk && (meshRendererCount > 0);

        Debug.Log($"[FMMascotPreview] Prefab='{loadedName}' | Renderers={meshRendererCount} | Mats={matCount} (Textured={texturedMatCount}, BadShaders={badShaderCount}, Win64->LinuxPreviewRebind={reboundForLinuxPreview})");
        Debug.Log($"[FMMascotPreview] Rig={RequiredRigNodes.Length - missingRig.Count}/{RequiredRigNodes.Length} (missing: [{string.Join(", ", missingRig)}]) | Flags=[{string.Join(", ", flagProps)}]");
        Debug.Log($"[FMMascotPreview] Bounds: minY={bounds.min.y:F4}m maxY={bounds.max.y:F4}m size=({bounds.size.x:F2}, {bounds.size.y:F2}, {bounds.size.z:F2}) | GroundOK={groundOk}");

        return stage;
    }

    private static void RenderFourAngleContactSheet(Bounds bounds, string outPng)
    {
        const int tileW = 768;
        const int tileH = 768;

        var camGo = new GameObject("PreviewCamera");
        var cam = camGo.AddComponent<Camera>();
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(0.06f, 0.09f, 0.14f, 1f);
        cam.fieldOfView = 34f;
        cam.nearClipPlane = 0.05f;
        cam.farClipPlane = 50f;
        cam.allowHDR = false;

        var urpCamData = camGo.AddComponent<UniversalAdditionalCameraData>();
        urpCamData.renderPostProcessing = false;
        urpCamData.antialiasing = AntialiasingMode.FastApproximateAntialiasing;

        // Compute framing distance so entire bounds fit comfortably in every view
        Vector3 center = new Vector3(bounds.center.x, bounds.center.y, bounds.center.z);
        float radius = Mathf.Max(bounds.extents.y * 1.18f, Mathf.Max(bounds.extents.x, bounds.extents.z) * 1.15f);
        float dist = (radius / Mathf.Tan(cam.fieldOfView * 0.5f * Mathf.Deg2Rad)) * 1.12f;

        // 4 Angles: Top-Left = Front (+Z), Top-Right = 3/4 Front-Right, Bottom-Left = Side (+X), Bottom-Right = Back (-Z)
        var views = new (Vector3 dir, int gridX, int gridY)[]
        {
            (new Vector3( 0.00f, 0.14f,  1.00f).normalized, 0, 1), // Top-Left: Front
            (new Vector3(-0.55f, 0.16f,  0.84f).normalized, 1, 1), // Top-Right: 3/4 Front
            (new Vector3(-1.00f, 0.10f,  0.12f).normalized, 0, 0), // Bottom-Left: Side Profile
            (new Vector3( 0.00f, 0.14f, -1.00f).normalized, 1, 0), // Bottom-Right: Back
        };

        var rt = new RenderTexture(tileW, tileH, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        rt.antiAliasing = 4;
        rt.Create();
        cam.targetTexture = rt;

        var sheet = new Texture2D(tileW * 2, tileH * 2, TextureFormat.RGB24, false);
        var tileTex = new Texture2D(tileW, tileH, TextureFormat.RGB24, false);

        RenderTexture prevRT = RenderTexture.active;
        // 1-frame warm-up render so URP shader variants & lights initialize before tile 0
        cam.transform.position = center + views[0].dir * dist;
        cam.transform.LookAt(center, Vector3.up);
        cam.Render();

        foreach (var v in views)
        {
            cam.transform.position = center + v.dir * dist;
            cam.transform.LookAt(center, Vector3.up);
            cam.Render();

            RenderTexture.active = rt;
            tileTex.ReadPixels(new Rect(0, 0, tileW, tileH), 0, 0);
            tileTex.Apply();

            sheet.SetPixels(v.gridX * tileW, v.gridY * tileH, tileW, tileH, tileTex.GetPixels());
        }
        RenderTexture.active = prevRT;
        sheet.Apply();

        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outPng)));
        File.WriteAllBytes(outPng, sheet.EncodeToPNG());

        cam.targetTexture = null;
        rt.Release();
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(tileTex);
        UnityEngine.Object.DestroyImmediate(sheet);
        UnityEngine.Object.DestroyImmediate(camGo);
    }

    private static void CreateDirLight(Transform parent, string name, Vector3 euler, Color color, float intensity)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.transform.rotation = Quaternion.Euler(euler);
        var l = go.AddComponent<Light>();
        l.type = LightType.Directional;
        l.color = color;
        l.intensity = intensity;
        l.shadows = LightShadows.None;
    }

    private static Shader GetLocalUrpLitShader()
    {
        Shader s = Shader.Find("Universal Render Pipeline/Lit");
        if (s == null)
            s = AssetDatabase.LoadAssetAtPath<Shader>("Packages/com.unity.render-pipelines.universal/Shaders/Lit.shader");
        return s;
    }

    private static void EnsureUrpReady()
    {
        const string urpAssetPath = "Assets/Settings/FM27_URP_Asset.asset";
        var urpAsset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(urpAssetPath);
        if (urpAsset != null)
        {
            GraphicsSettings.defaultRenderPipeline = urpAsset;
            QualitySettings.renderPipeline = urpAsset;
        }
        PlayerSettings.colorSpace = ColorSpace.Linear;
    }

    public static void InspectBundleCLI()
    {
        string[] args = Environment.GetCommandLineArgs();
        string bundlePath = GetArg(args, "-bundlePath");
        if (string.IsNullOrEmpty(bundlePath) || !File.Exists(bundlePath))
        {
            Debug.LogError($"[FMMascotInspect] Missing -bundlePath: {bundlePath}");
            EditorApplication.Exit(1);
            return;
        }
        AssetBundle bundle = null;
        try
        {
            AssetBundle.UnloadAllAssetBundles(true);
            bundle = AssetBundle.LoadFromFile(bundlePath);
            string[] names = bundle.GetAllAssetNames();
            GameObject prefab = null;
            foreach (string n in names)
            {
                if (n.EndsWith(".prefab", StringComparison.OrdinalIgnoreCase))
                {
                    prefab = bundle.LoadAsset<GameObject>(n);
                    break;
                }
            }
            var seenMats = new HashSet<Material>();
            var renderers = prefab.GetComponentsInChildren<Renderer>(true);
            Debug.Log($"[FMMascotInspect] === {Path.GetFileName(bundlePath)} (Renderers={renderers.Length}) ===");
            if (renderers.Length > 0)
            {
                var r0 = renderers[0];
                Debug.Log($"[FMMascotInspect] Renderer[0] '{r0.name}': cast={r0.shadowCastingMode} recv={r0.receiveShadows} lightProbes={r0.lightProbeUsage} reflProbes={r0.reflectionProbeUsage} motion={r0.motionVectorGenerationMode} layer={r0.gameObject.layer}");
            }
            int matPrinted = 0;
            foreach (var r in renderers)
            {
                foreach (var m in r.sharedMaterials)
                {
                    if (m == null || !seenMats.Add(m)) continue;
                    if (matPrinted < 8)
                    {
                        Color bc = m.HasProperty("_BaseColor") ? m.GetColor("_BaseColor") : Color.clear;
                        Color ec = m.HasProperty("_EmissionColor") ? m.GetColor("_EmissionColor") : Color.clear;
                        float met = m.HasProperty("_Metallic") ? m.GetFloat("_Metallic") : -1f;
                        float smo = m.HasProperty("_Smoothness") ? m.GetFloat("_Smoothness") : -1f;
                        float spec = m.HasProperty("_SpecularHighlights") ? m.GetFloat("_SpecularHighlights") : -1f;
                        float env = m.HasProperty("_EnvironmentReflections") ? m.GetFloat("_EnvironmentReflections") : -1f;
                        float recv = m.HasProperty("_ReceiveShadows") ? m.GetFloat("_ReceiveShadows") : -1f;
                        float surf = m.HasProperty("_Surface") ? m.GetFloat("_Surface") : -1f;
                        Texture bm = m.HasProperty("_BaseMap") ? m.GetTexture("_BaseMap") : null;
                        string bmInfo = bm != null ? $"{bm.name}({bm.width}x{bm.height},sRGB={(bm is Texture2D t2 ? t2.isDataSRGB.ToString() : "?")})" : "null";
                        string kws = string.Join(",", m.shaderKeywords);
                        Debug.Log($"[FMMascotInspect] Mat '{m.name}': shader='{m.shader.name}' q={m.renderQueue} base=({bc.r:F3},{bc.g:F3},{bc.b:F3},{bc.a:F2}) emiss=({ec.r:F3},{ec.g:F3},{ec.b:F3}) met={met:F2} smo={smo:F2} spec={spec:F1} env={env:F1} recv={recv:F1} surf={surf:F1} map={bmInfo} kws=[{kws}] giFlags={m.globalIlluminationFlags}");
                        matPrinted++;
                    }
                }
            }
            bundle.Unload(true);
            EditorApplication.Exit(0);
        }
        catch (Exception ex)
        {
            Debug.LogError("[FMMascotInspect] FAILED: " + ex);
            if (bundle != null) bundle.Unload(true);
            EditorApplication.Exit(2);
        }
    }

    private static string GetArg(string[] args, string name)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i] == name) return args[i + 1];
        }
        return null;
    }
}
