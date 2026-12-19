using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

/// <summary>
/// Standalone Unity 6 URP GLB -> FMMascotMod AssetBundle (.bundle) compiler.
/// Reproduces the exact format used by FMMascotMod.dll:
/// - Prefab path: Assets/ImportMascot/Generated_<lowerName>/<lowerName>.prefab
/// - Shader: Universal Render Pipeline/Lit (exact sRGB _BaseColor, _BaseMap, _MainTex)
/// - BuildTarget: StandaloneWindows64 (targetPlatform = 19)
/// - Compression: ChunkBasedCompression (LZ4HC, UnityFS v8)
/// </summary>
public static class FMMascotBundleBuilder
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

    [MenuItem("Tools/FMMascotMod/Build .bundle from .GLB...")]
    public static void BuildFromMenu()
    {
        string glbPath = EditorUtility.OpenFilePanel("Select FM27 Mascot .GLB", "", "glb");
        if (string.IsNullOrEmpty(glbPath)) return;

        string defaultName = Path.GetFileNameWithoutExtension(glbPath).ToLowerInvariant();
        string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../bundles"));
        BuildBundle(glbPath, outDir, defaultName);
    }

    public static void BuildFromCLI()
    {
        string[] args = Environment.GetCommandLineArgs();
        string glbPath = GetArg(args, "-glbPath");
        string outDir = GetArg(args, "-outDir");
        string bundleName = GetArg(args, "-bundleName");

        if (string.IsNullOrEmpty(glbPath))
        {
            Debug.LogError("[FMMascotBuilder] Missing -glbPath argument.");
            EditorApplication.Exit(1);
            return;
        }
        if (string.IsNullOrEmpty(outDir))
        {
            outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../bundles"));
        }
        if (string.IsNullOrEmpty(bundleName))
        {
            bundleName = Path.GetFileNameWithoutExtension(glbPath).ToLowerInvariant();
        }
        bundleName = bundleName.ToLowerInvariant().Replace(".bundle", "");

        try
        {
            BuildBundle(glbPath, outDir, bundleName);
            Debug.Log("[FMMascotBuilder] SUCCESS!");
            EditorApplication.Exit(0);
        }
        catch (Exception ex)
        {
            Debug.LogError("[FMMascotBuilder] FAILED: " + ex);
            EditorApplication.Exit(2);
        }
    }

    /// <summary>
    /// Compiles all .glb files matching -prefix (default "dk_") in -glbDir into Win64 Forward+ URP .bundle files
    /// in a single Unity Editor launch!
    /// </summary>
    public static void BuildBatchCLI()
    {
        string[] args = Environment.GetCommandLineArgs();
        string glbDir = GetArg(args, "-glbDir");
        string outDir = GetArg(args, "-outDir");
        string prefix = GetArg(args, "-prefix") ?? "dk_";

        if (string.IsNullOrEmpty(glbDir) || !Directory.Exists(glbDir))
        {
            Debug.LogError($"[FMMascotBatch] Missing or invalid -glbDir: {glbDir}");
            EditorApplication.Exit(1);
            return;
        }
        if (string.IsNullOrEmpty(outDir))
            outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../bundles"));

        try
        {
            EnsureUrpActive();
            string[] glbs = Directory.GetFiles(glbDir, "*.glb");
            Array.Sort(glbs, StringComparer.OrdinalIgnoreCase);

            var builds = new List<AssetBundleBuild>();
            int builtPrefabs = 0;
            foreach (string glbPath in glbs)
            {
                string stem = Path.GetFileNameWithoutExtension(glbPath).ToLowerInvariant();
                if (!string.IsNullOrEmpty(prefix) && !stem.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    continue;

                string prefabPath = ImportGlbToPrefab(glbPath, stem);
                string bundleFileName = $"{SanitizeName(stem)}.bundle";
                builds.Add(new AssetBundleBuild
                {
                    assetBundleName = bundleFileName,
                    assetNames = new[] { prefabPath }
                });
                builtPrefabs++;
                Debug.Log($"[FMMascotBatch] [{builtPrefabs}] Prefab ready -> {bundleFileName}");
            }

            if (builds.Count == 0)
                throw new Exception($"No .glb files matching prefix '{prefix}' found in {glbDir}");

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Directory.CreateDirectory(outDir);

            AssetBundleManifest manifest = BuildPipeline.BuildAssetBundles(
                outDir,
                builds.ToArray(),
                BuildAssetBundleOptions.ChunkBasedCompression | BuildAssetBundleOptions.ForceRebuildAssetBundle,
                BuildTarget.StandaloneWindows64
            );
            if (manifest == null)
                throw new Exception("BuildPipeline.BuildAssetBundles returned null!");

            Debug.Log($"[FMMascotBatch] SUCCESS! Compiled {builds.Count} Win64 Forward+ URP .bundle files into '{outDir}'.");
            EditorApplication.Exit(0);
        }
        catch (Exception ex)
        {
            Debug.LogError("[FMMascotBatch] FAILED: " + ex);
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

    public static void BuildBundle(string glbPath, string outDir, string bundleNameLower)
    {
        EnsureUrpActive();
        string safeLower = SanitizeName(bundleNameLower);
        string prefabPath = ImportGlbToPrefab(glbPath, safeLower);

        // 7. Compile Windows64 LZ4HC AssetBundle (.bundle)
        Directory.CreateDirectory(outDir);
        string bundleFileName = $"{safeLower}.bundle";
        var build = new AssetBundleBuild
        {
            assetBundleName = bundleFileName,
            assetNames = new[] { prefabPath }
        };

        AssetBundleManifest manifest = BuildPipeline.BuildAssetBundles(
            outDir,
            new[] { build },
            BuildAssetBundleOptions.ChunkBasedCompression | BuildAssetBundleOptions.ForceRebuildAssetBundle,
            BuildTarget.StandaloneWindows64
        );

        if (manifest == null)
            throw new Exception("BuildPipeline.BuildAssetBundles returned null!");

        string finalBundlePath = Path.Combine(outDir, bundleFileName);
        if (!File.Exists(finalBundlePath))
            throw new Exception($"Expected bundle was not written: {finalBundlePath}");

        long bytes = new FileInfo(finalBundlePath).Length;
        Debug.Log($"[FMMascotBuilder] Built '{finalBundlePath}' ({bytes:N0} bytes) | Prefab: {prefabPath}");
    }

    public static string ImportGlbToPrefab(string glbPath, string bundleNameLower)
    {
        if (!File.Exists(glbPath))
            throw new FileNotFoundException("GLB file not found", glbPath);

        string origStem = Path.GetFileNameWithoutExtension(glbPath);
        string safeLower = SanitizeName(bundleNameLower);
        string genFolder = $"Assets/ImportMascot/Generated_{safeLower}";
        string texFolder = $"{genFolder}/Textures";
        string matFolder = $"{genFolder}/Materials";
        string meshFolder = $"{genFolder}/Meshes";
        string prefabPath = $"{genFolder}/{safeLower}.prefab";

        Debug.Log($"[FMMascotBuilder] Building '{safeLower}.bundle' from '{glbPath}'...");

        // Ensure clean output folders inside Unity project
        if (AssetDatabase.IsValidFolder(genFolder))
            AssetDatabase.DeleteAsset(genFolder);

        EnsureAssetFolder("Assets/ImportMascot");
        EnsureAssetFolder(genFolder);
        EnsureAssetFolder(texFolder);
        EnsureAssetFolder(matFolder);
        EnsureAssetFolder(meshFolder);

        // 1. Read & Parse GLB Binary
        byte[] glbBytes = File.ReadAllBytes(glbPath);
        ParseGlb(glbBytes, out Dictionary<string, object> gltf, out byte[] binChunk);

        var bufferViews = GetList(gltf, "bufferViews");
        var accessors = GetList(gltf, "accessors");
        var images = GetList(gltf, "images");
        var samplers = GetList(gltf, "samplers");
        var textures = GetList(gltf, "textures");
        var gltfMaterials = GetList(gltf, "materials");
        var gltfMeshes = GetList(gltf, "meshes");
        var gltfNodes = GetList(gltf, "nodes");

        // 2. Extract Textures as real Unity PNG assets
        var unityTextures = new List<Texture2D>();
        if (textures != null)
        {
            for (int tIdx = 0; tIdx < textures.Count; tIdx++)
            {
                var texObj = (Dictionary<string, object>)textures[tIdx];
                int imgIdx = GetInt(texObj, "source", -1);
                int sampIdx = GetInt(texObj, "sampler", -1);
                if (imgIdx < 0 || images == null || imgIdx >= images.Count)
                {
                    unityTextures.Add(null);
                    continue;
                }

                var imgObj = (Dictionary<string, object>)images[imgIdx];
                byte[] imgBytes = ExtractImageBytes(imgObj, bufferViews, binChunk);
                string mime = GetString(imgObj, "mimeType", "image/png");
                string ext = mime.Contains("jpeg") || mime.Contains("jpg") ? ".jpg" : ".png";
                string texAssetPath = $"{texFolder}/Tex_Mascot_{tIdx}{ext}";
                string texFullPath = Path.Combine(Path.GetDirectoryName(Application.dataPath), texAssetPath);
                File.WriteAllBytes(texFullPath, imgBytes);

                AssetDatabase.ImportAsset(texAssetPath, ImportAssetOptions.ForceUpdate);
                var importer = AssetImporter.GetAtPath(texAssetPath) as TextureImporter;
                if (importer != null)
                {
                    importer.textureType = TextureImporterType.Default;
                    importer.sRGBTexture = true;
                    importer.alphaIsTransparency = true;
                    importer.mipmapEnabled = true;
                    importer.anisoLevel = 8;
                    importer.maxTextureSize = 2048;
                    importer.textureCompression = TextureImporterCompression.CompressedHQ;

                    TextureWrapMode wrapU = TextureWrapMode.Repeat;
                    TextureWrapMode wrapV = TextureWrapMode.Repeat;
                    if (sampIdx >= 0 && samplers != null && sampIdx < samplers.Count)
                    {
                        var samp = (Dictionary<string, object>)samplers[sampIdx];
                        wrapU = MapWrapMode(GetInt(samp, "wrapS", 10497));
                        wrapV = MapWrapMode(GetInt(samp, "wrapT", 10497));
                    }
                    importer.wrapModeU = wrapU;
                    importer.wrapModeV = wrapV;
                    importer.SaveAndReimport();
                }

                var loadedTex = AssetDatabase.LoadAssetAtPath<Texture2D>(texAssetPath);
                unityTextures.Add(loadedTex);
            }
        }

        // 3. Create Universal Render Pipeline/Lit Materials
        Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
        if (urpLit == null)
        {
            urpLit = AssetDatabase.LoadAssetAtPath<Shader>("Packages/com.unity.render-pipelines.universal/Shaders/Lit.shader");
        }
        if (urpLit == null)
            throw new Exception("Could not find 'Universal Render Pipeline/Lit' shader!");

        var unityMaterials = new List<Material>();
        if (gltfMaterials != null)
        {
            for (int mIdx = 0; mIdx < gltfMaterials.Count; mIdx++)
            {
                var matObj = (Dictionary<string, object>)gltfMaterials[mIdx];
                var mat = new Material(urpLit);
                mat.name = $"Mat_mascot_{mIdx}";

                Color baseColor = Color.white;
                Texture2D baseTex = null;
                Vector2 texScale = Vector2.one;
                Vector2 texOffset = Vector2.zero;

                if (matObj.TryGetValue("pbrMetallicRoughness", out object pbrRaw) && pbrRaw is Dictionary<string, object> pbr)
                {
                    var bcf = GetList(pbr, "baseColorFactor");
                    if (bcf != null && bcf.Count >= 4)
                    {
                        // glTF baseColorFactor is linear RGB; Unity URP _BaseColor serializes sRGB (.gamma)
                        float lr = ToFloat(bcf[0]);
                        float lg = ToFloat(bcf[1]);
                        float lb = ToFloat(bcf[2]);
                        float la = ToFloat(bcf[3]);
                        baseColor = new Color(lr, lg, lb, la).gamma;
                    }

                    if (pbr.TryGetValue("baseColorTexture", out object bctRaw) && bctRaw is Dictionary<string, object> bct)
                    {
                        int texIdx = GetInt(bct, "index", -1);
                        if (texIdx >= 0 && texIdx < unityTextures.Count && unityTextures[texIdx] != null)
                        {
                            baseTex = unityTextures[texIdx];
                            mat.SetTexture("_BaseMap", baseTex);
                            mat.SetTexture("_MainTex", baseTex);

                            // Apply KHR_texture_transform (e.g. repeat 3x3 on plush textures)
                            if (bct.TryGetValue("extensions", out object extRaw) && extRaw is Dictionary<string, object> exts &&
                                exts.TryGetValue("KHR_texture_transform", out object ttRaw) && ttRaw is Dictionary<string, object> tt)
                            {
                                var sc = GetList(tt, "scale");
                                if (sc != null && sc.Count >= 2)
                                    texScale = new Vector2(ToFloat(sc[0]), ToFloat(sc[1]));
                                var of = GetList(tt, "offset");
                                if (of != null && of.Count >= 2)
                                    texOffset = new Vector2(ToFloat(of[0]), ToFloat(of[1]));

                                // Convert glTF top-left UV offset to Unity bottom-left UV offset
                                texOffset = new Vector2(texOffset.x, 1f - texOffset.y - texScale.y);
                                mat.SetTextureScale("_BaseMap", texScale);
                                mat.SetTextureOffset("_BaseMap", texOffset);
                                mat.SetTextureScale("_MainTex", texScale);
                                mat.SetTextureOffset("_MainTex", texOffset);
                            }
                        }
                    }
                }

                // Match FMMascotMod's calibrated FM27 stadium plush lighting (matches official bundles like Lyon & Sammy):
                // - Matte non-metallic plush (Metallic=0, Smoothness=0.12, SpecularHighlights=OFF) so shadowed faces don't darken
                // - Double-sided rendering (_Cull=0, _DOUBLESIDED_ON)
                // - Subtle 18% self-lit ambient fill (_EmissionColor = baseColor * 0.18 + _EmissionMap = _BaseMap)
                //   so mascots remain bright & readable in overcast / shaded stadium corners
                mat.SetColor("_BaseColor", baseColor);
                mat.SetColor("_Color", baseColor);
                mat.SetFloat("_Metallic", 0f);
                mat.SetFloat("_Smoothness", 0.12f);
                mat.SetFloat("_SpecularHighlights", 0f);
                mat.EnableKeyword("_SPECULARHIGHLIGHTS_OFF");
                mat.SetFloat("_EnvironmentReflections", 1f);
                mat.SetFloat("_ReceiveShadows", 1f);
                mat.SetFloat("_Cull", 0f);
                mat.EnableKeyword("_DOUBLESIDED_ON");

                Color emissColor = new Color(baseColor.r * 0.18f, baseColor.g * 0.18f, baseColor.b * 0.18f, 1f);
                mat.SetColor("_EmissionColor", emissColor);
                if (baseTex != null)
                {
                    mat.SetTexture("_EmissionMap", baseTex);
                    mat.SetTextureScale("_EmissionMap", texScale);
                    mat.SetTextureOffset("_EmissionMap", texOffset);
                }
                mat.EnableKeyword("_EMISSION");
                mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;

                string alphaMode = GetString(matObj, "alphaMode", "OPAQUE");
                if (alphaMode == "MASK")
                {
                    float cutoff = GetFloat(matObj, "alphaCutoff", 0.5f);
                    mat.SetFloat("_AlphaClip", 1f);
                    mat.SetFloat("_Cutoff", cutoff);
                    mat.EnableKeyword("_ALPHATEST_ON");
                    mat.renderQueue = (int)RenderQueue.AlphaTest;
                }
                else if (alphaMode == "BLEND")
                {
                    mat.SetFloat("_Surface", 1f);
                    mat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                    mat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                    mat.SetFloat("_ZWrite", 0f);
                    mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                    mat.renderQueue = (int)RenderQueue.Transparent;
                }

                string matPath = $"{matFolder}/Mat_mascot_{mIdx}.mat";
                AssetDatabase.CreateAsset(mat, matPath);
                unityMaterials.Add(AssetDatabase.LoadAssetAtPath<Material>(matPath));
            }
        }

        // Default fallback material if any primitive omits material index
        Material defaultMat = new Material(urpLit);
        defaultMat.name = "Mat_mascot_default";
        defaultMat.SetColor("_BaseColor", Color.white);
        defaultMat.SetFloat("_Metallic", 0f);
        defaultMat.SetFloat("_Smoothness", 0.12f);
        defaultMat.SetFloat("_SpecularHighlights", 0f);
        defaultMat.EnableKeyword("_SPECULARHIGHLIGHTS_OFF");
        defaultMat.SetFloat("_Cull", 0f);
        defaultMat.EnableKeyword("_DOUBLESIDED_ON");
        defaultMat.SetColor("_EmissionColor", new Color(0.18f, 0.18f, 0.18f, 1f));
        defaultMat.EnableKeyword("_EMISSION");
        defaultMat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
        AssetDatabase.CreateAsset(defaultMat, $"{matFolder}/Mat_mascot_default.mat");
        defaultMat = AssetDatabase.LoadAssetAtPath<Material>($"{matFolder}/Mat_mascot_default.mat");

        // 4. Build Unity Meshes (glTF right-handed -> Unity left-handed via x -> -x + flipped winding)
        var unityMeshes = new List<Mesh>();
        var unityMeshMats = new List<Material[]>();
        if (gltfMeshes != null)
        {
            for (int meshIdx = 0; meshIdx < gltfMeshes.Count; meshIdx++)
            {
                var meshObj = (Dictionary<string, object>)gltfMeshes[meshIdx];
                var prims = GetList(meshObj, "primitives");
                if (prims == null || prims.Count == 0)
                {
                    unityMeshes.Add(null);
                    unityMeshMats.Add(Array.Empty<Material>());
                    continue;
                }

                var combinedVerts = new List<Vector3>();
                var combinedNormals = new List<Vector3>();
                var combinedUVs = new List<Vector2>();
                var subMeshIndices = new List<int[]>();
                var matsForMesh = new List<Material>();

                bool hasNormals = true;
                bool hasUVs = true;

                for (int pIdx = 0; pIdx < prims.Count; pIdx++)
                {
                    var prim = (Dictionary<string, object>)prims[pIdx];
                    var attrs = (Dictionary<string, object>)prim["attributes"];
                    int posAcc = GetInt(attrs, "POSITION", -1);
                    if (posAcc < 0) continue;

                    int baseVertex = combinedVerts.Count;
                    Vector3[] posArr = ReadVec3Array(accessors, bufferViews, binChunk, posAcc);
                    for (int i = 0; i < posArr.Length; i++)
                    {
                        // Right-handed (+Z fwd, +X left) -> Unity left-handed (+Z fwd, -X left)
                        combinedVerts.Add(new Vector3(-posArr[i].x, posArr[i].y, posArr[i].z));
                    }

                    int normAcc = GetInt(attrs, "NORMAL", -1);
                    if (normAcc >= 0)
                    {
                        Vector3[] normArr = ReadVec3Array(accessors, bufferViews, binChunk, normAcc);
                        for (int i = 0; i < normArr.Length; i++)
                            combinedNormals.Add(new Vector3(-normArr[i].x, normArr[i].y, normArr[i].z));
                    }
                    else
                    {
                        hasNormals = false;
                    }

                    int uvAcc = GetInt(attrs, "TEXCOORD_0", -1);
                    if (uvAcc >= 0)
                    {
                        Vector2[] uvArr = ReadVec2Array(accessors, bufferViews, binChunk, uvAcc);
                        for (int i = 0; i < uvArr.Length; i++)
                            combinedUVs.Add(new Vector2(uvArr[i].x, 1f - uvArr[i].y));
                    }
                    else
                    {
                        hasUVs = false;
                    }

                    int idxAcc = GetInt(prim, "indices", -1);
                    int[] tris;
                    if (idxAcc >= 0)
                    {
                        tris = ReadIndexArray(accessors, bufferViews, binChunk, idxAcc);
                    }
                    else
                    {
                        tris = new int[posArr.Length];
                        for (int i = 0; i < posArr.Length; i++) tris[i] = i;
                    }

                    // Offset indices by baseVertex and flip winding (i0, i2, i1) for x -> -x reflection
                    for (int t = 0; t + 2 < tris.Length; t += 3)
                    {
                        int a = tris[t] + baseVertex;
                        int b = tris[t + 1] + baseVertex;
                        int c = tris[t + 2] + baseVertex;
                        tris[t] = a;
                        tris[t + 1] = c;
                        tris[t + 2] = b;
                    }

                    subMeshIndices.Add(tris);

                    int matIdx = GetInt(prim, "material", -1);
                    Material m = (matIdx >= 0 && matIdx < unityMaterials.Count) ? unityMaterials[matIdx] : defaultMat;
                    matsForMesh.Add(m);
                }

                var mesh = new Mesh();
                mesh.name = $"Mesh_{meshIdx}";
                if (combinedVerts.Count > 65535)
                    mesh.indexFormat = IndexFormat.UInt32;

                mesh.SetVertices(combinedVerts);
                if (hasNormals && combinedNormals.Count == combinedVerts.Count)
                    mesh.SetNormals(combinedNormals);
                if (hasUVs && combinedUVs.Count == combinedVerts.Count)
                    mesh.SetUVs(0, combinedUVs);

                mesh.subMeshCount = subMeshIndices.Count;
                for (int s = 0; s < subMeshIndices.Count; s++)
                    mesh.SetTriangles(subMeshIndices[s], s);

                if (!hasNormals || combinedNormals.Count != combinedVerts.Count)
                    mesh.RecalculateNormals();
                mesh.RecalculateBounds();

                string meshPath = $"{meshFolder}/Mesh_{meshIdx}.asset";
                AssetDatabase.CreateAsset(mesh, meshPath);
                unityMeshes.Add(AssetDatabase.LoadAssetAtPath<Mesh>(meshPath));
                unityMeshMats.Add(matsForMesh.ToArray());
            }
        }

        // 5. Reconstruct Scene Hierarchy
        var nodeGameObjects = new GameObject[gltfNodes.Count];
        for (int nIdx = 0; nIdx < gltfNodes.Count; nIdx++)
        {
            var nObj = (Dictionary<string, object>)gltfNodes[nIdx];
            string nName = GetString(nObj, "name", $"Node_{nIdx}");
            var go = new GameObject(nName);
            nodeGameObjects[nIdx] = go;

            int meshIdx = GetInt(nObj, "mesh", -1);
            if (meshIdx >= 0 && meshIdx < unityMeshes.Count && unityMeshes[meshIdx] != null)
            {
                var mf = go.AddComponent<MeshFilter>();
                mf.sharedMesh = unityMeshes[meshIdx];
                var mr = go.AddComponent<MeshRenderer>();
                mr.sharedMaterials = unityMeshMats[meshIdx];
            }
        }

        // Parent children first
        for (int nIdx = 0; nIdx < gltfNodes.Count; nIdx++)
        {
            var nObj = (Dictionary<string, object>)gltfNodes[nIdx];
            var children = GetList(nObj, "children");
            if (children != null)
            {
                for (int c = 0; c < children.Count; c++)
                {
                    int childIdx = Convert.ToInt32(children[c]);
                    if (childIdx >= 0 && childIdx < nodeGameObjects.Length)
                        nodeGameObjects[childIdx].transform.SetParent(nodeGameObjects[nIdx].transform, false);
                }
            }
        }

        // Apply local transforms (converted from glTF right-handed -> Unity left-handed)
        for (int nIdx = 0; nIdx < gltfNodes.Count; nIdx++)
        {
            var nObj = (Dictionary<string, object>)gltfNodes[nIdx];
            ApplyGltfTransformToUnity(nodeGameObjects[nIdx].transform, nObj);
        }

        // Determine scene root(s)
        var scenes = GetList(gltf, "scenes");
        int sceneIdx = GetInt(gltf, "scene", 0);
        var rootNodes = new List<int>();
        if (scenes != null && sceneIdx >= 0 && sceneIdx < scenes.Count)
        {
            var sc = (Dictionary<string, object>)scenes[sceneIdx];
            var scNodes = GetList(sc, "nodes");
            if (scNodes != null)
            {
                foreach (var rn in scNodes) rootNodes.Add(Convert.ToInt32(rn));
            }
        }

        GameObject prefabRoot;
        if (rootNodes.Count == 1)
        {
            prefabRoot = nodeGameObjects[rootNodes[0]];
            prefabRoot.name = origStem;
        }
        else
        {
            prefabRoot = new GameObject(origStem);
            foreach (int rn in rootNodes)
                nodeGameObjects[rn].transform.SetParent(prefabRoot.transform, false);
        }

        // Verify all 16 FMMascotMod Rig_* nodes & world bounds
        var foundRig = new HashSet<string>();
        foreach (var tr in prefabRoot.GetComponentsInChildren<Transform>(true))
            foundRig.Add(tr.name);

        int missingCount = 0;
        foreach (var req in RequiredRigNodes)
        {
            if (!foundRig.Contains(req))
            {
                Debug.LogWarning($"[FMMascotBuilder] Missing required rig node: {req}");
                missingCount++;
            }
        }

        Bounds totalBounds = new Bounds();
        bool hasBounds = false;
        foreach (var mr in prefabRoot.GetComponentsInChildren<MeshRenderer>(true))
        {
            if (!hasBounds) { totalBounds = mr.bounds; hasBounds = true; }
            else totalBounds.Encapsulate(mr.bounds);
        }
        Debug.Log($"[FMMascotBuilder] Rig check: {RequiredRigNodes.Length - missingCount}/{RequiredRigNodes.Length} joints | Bounds minY={totalBounds.min.y:F4}m maxY={totalBounds.max.y:F4}m height={totalBounds.size.y:F2}m");

        // 6. Save Prefab & Clean Scene Object
        PrefabUtility.SaveAsPrefabAsset(prefabRoot, prefabPath);
        UnityEngine.Object.DestroyImmediate(prefabRoot);
        AssetDatabase.SaveAssets();
        AssetDatabase.Refresh();
        return prefabPath;
    }

    private static void ApplyGltfTransformToUnity(Transform tr, Dictionary<string, object> nObj)
    {
        var matList = GetList(nObj, "matrix");
        if (matList != null && matList.Count == 16)
        {
            // glTF column-major 4x4 matrix
            Matrix4x4 m = new Matrix4x4();
            for (int col = 0; col < 4; col++)
            {
                for (int row = 0; row < 4; row++)
                {
                    m[row, col] = ToFloat(matList[col * 4 + row]);
                }
            }

            // Conjugate by S = diag(-1, 1, 1, 1): flip [0,1], [0,2], [0,3], [1,0], [2,0]
            m[0, 1] = -m[0, 1];
            m[0, 2] = -m[0, 2];
            m[0, 3] = -m[0, 3];
            m[1, 0] = -m[1, 0];
            m[2, 0] = -m[2, 0];

            Vector3 pos = new Vector3(m[0, 3], m[1, 3], m[2, 3]);
            Vector3 c0 = new Vector3(m[0, 0], m[1, 0], m[2, 0]);
            Vector3 c1 = new Vector3(m[0, 1], m[1, 1], m[2, 1]);
            Vector3 c2 = new Vector3(m[0, 2], m[1, 2], m[2, 2]);

            float sx = c0.magnitude;
            float sy = c1.magnitude;
            float sz = c2.magnitude;

            // Check reflection determinant (left-handed basis has det > 0 when c0 x c1 aligns with +c2)
            if (Vector3.Dot(Vector3.Cross(c0, c1), c2) < 0f)
            {
                sx = -sx;
                c0 = -c0;
            }

            Vector3 forward = sz > 1e-6f ? (c2 / sz) : Vector3.forward;
            Vector3 up = sy > 1e-6f ? (c1 / sy) : Vector3.up;
            Quaternion rot = Quaternion.LookRotation(forward, up);

            tr.localPosition = pos;
            tr.localRotation = rot;
            tr.localScale = new Vector3(sx, sy, sz);
        }
        else
        {
            var tList = GetList(nObj, "translation");
            if (tList != null && tList.Count >= 3)
                tr.localPosition = new Vector3(-ToFloat(tList[0]), ToFloat(tList[1]), ToFloat(tList[2]));

            var rList = GetList(nObj, "rotation");
            if (rList != null && rList.Count >= 4)
                tr.localRotation = new Quaternion(ToFloat(rList[0]), -ToFloat(rList[1]), -ToFloat(rList[2]), ToFloat(rList[3]));

            var sList = GetList(nObj, "scale");
            if (sList != null && sList.Count >= 3)
                tr.localScale = new Vector3(ToFloat(sList[0]), ToFloat(sList[1]), ToFloat(sList[2]));
        }
    }

    private static TextureWrapMode MapWrapMode(int gltfWrap)
    {
        switch (gltfWrap)
        {
            case 33071: return TextureWrapMode.Clamp;
            case 33648: return TextureWrapMode.Mirror;
            default: return TextureWrapMode.Repeat;
        }
    }

    private static byte[] ExtractImageBytes(Dictionary<string, object> imgObj, List<object> bufferViews, byte[] binChunk)
    {
        int bvIdx = GetInt(imgObj, "bufferView", -1);
        if (bvIdx >= 0 && bufferViews != null && bvIdx < bufferViews.Count)
        {
            var bv = (Dictionary<string, object>)bufferViews[bvIdx];
            int offset = GetInt(bv, "byteOffset", 0);
            int length = GetInt(bv, "byteLength", 0);
            byte[] slice = new byte[length];
            Buffer.BlockCopy(binChunk, offset, slice, 0, length);
            return slice;
        }
        string uri = GetString(imgObj, "uri", "");
        if (uri.StartsWith("data:"))
        {
            int comma = uri.IndexOf(',');
            if (comma >= 0) return Convert.FromBase64String(uri.Substring(comma + 1));
        }
        throw new Exception("Unsupported glTF image source (no bufferView or data URI).");
    }

    private static Vector3[] ReadVec3Array(List<object> accessors, List<object> bufferViews, byte[] bin, int accIdx)
    {
        var acc = (Dictionary<string, object>)accessors[accIdx];
        var bv = (Dictionary<string, object>)bufferViews[GetInt(acc, "bufferView", 0)];
        int count = GetInt(acc, "count", 0);
        int compType = GetInt(acc, "componentType", 5126);
        int offset = GetInt(bv, "byteOffset", 0) + GetInt(acc, "byteOffset", 0);
        int stride = GetInt(bv, "byteStride", 0);
        int elemSize = compType == 5126 ? 12 : 6;
        if (stride <= 0) stride = elemSize;

        var res = new Vector3[count];
        for (int i = 0; i < count; i++)
        {
            int o = offset + i * stride;
            res[i] = new Vector3(
                BitConverter.ToSingle(bin, o),
                BitConverter.ToSingle(bin, o + 4),
                BitConverter.ToSingle(bin, o + 8)
            );
        }
        return res;
    }

    private static Vector2[] ReadVec2Array(List<object> accessors, List<object> bufferViews, byte[] bin, int accIdx)
    {
        var acc = (Dictionary<string, object>)accessors[accIdx];
        var bv = (Dictionary<string, object>)bufferViews[GetInt(acc, "bufferView", 0)];
        int count = GetInt(acc, "count", 0);
        int offset = GetInt(bv, "byteOffset", 0) + GetInt(acc, "byteOffset", 0);
        int stride = GetInt(bv, "byteStride", 0);
        if (stride <= 0) stride = 8;

        var res = new Vector2[count];
        for (int i = 0; i < count; i++)
        {
            int o = offset + i * stride;
            res[i] = new Vector2(
                BitConverter.ToSingle(bin, o),
                BitConverter.ToSingle(bin, o + 4)
            );
        }
        return res;
    }

    private static int[] ReadIndexArray(List<object> accessors, List<object> bufferViews, byte[] bin, int accIdx)
    {
        var acc = (Dictionary<string, object>)accessors[accIdx];
        var bv = (Dictionary<string, object>)bufferViews[GetInt(acc, "bufferView", 0)];
        int count = GetInt(acc, "count", 0);
        int compType = GetInt(acc, "componentType", 5123);
        int offset = GetInt(bv, "byteOffset", 0) + GetInt(acc, "byteOffset", 0);
        int stride = GetInt(bv, "byteStride", 0);
        int compSize = compType == 5125 ? 4 : (compType == 5123 ? 2 : 1);
        if (stride <= 0) stride = compSize;

        var res = new int[count];
        for (int i = 0; i < count; i++)
        {
            int o = offset + i * stride;
            if (compType == 5125) res[i] = (int)BitConverter.ToUInt32(bin, o);
            else if (compType == 5123) res[i] = BitConverter.ToUInt16(bin, o);
            else res[i] = bin[o];
        }
        return res;
    }

    private static void ParseGlb(byte[] bytes, out Dictionary<string, object> jsonRoot, out byte[] binChunk)
    {
        uint magic = BitConverter.ToUInt32(bytes, 0);
        uint version = BitConverter.ToUInt32(bytes, 4);
        if (magic != 0x46546C67 || version != 2)
            throw new Exception("Invalid GLB 2.0 header.");

        int pos = 12;
        jsonRoot = null;
        binChunk = Array.Empty<byte>();
        while (pos + 8 <= bytes.Length)
        {
            int chunkLen = (int)BitConverter.ToUInt32(bytes, pos);
            uint chunkType = BitConverter.ToUInt32(bytes, pos + 4);
            pos += 8;

            if (chunkType == 0x4E4F534A) // JSON
            {
                string jsonStr = Encoding.UTF8.GetString(bytes, pos, chunkLen);
                jsonRoot = (Dictionary<string, object>)MiniJson.Parse(jsonStr);
            }
            else if (chunkType == 0x004E4942) // BIN
            {
                binChunk = new byte[chunkLen];
                Buffer.BlockCopy(bytes, pos, binChunk, 0, chunkLen);
            }
            pos += chunkLen;
        }
        if (jsonRoot == null)
            throw new Exception("GLB missing JSON chunk.");
    }

    private static void EnsureUrpActive()
    {
        EnsureAssetFolder("Assets/Settings");
        const string rendererPath = "Assets/Settings/FM27_URP_Renderer.asset";
        const string urpAssetPath = "Assets/Settings/FM27_URP_Asset.asset";

        var rendererData = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rendererPath);
        if (rendererData == null)
        {
            rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rendererData, rendererPath);
        }

        // Enforce Forward+ rendering mode so Unity retains FORWARD_PLUS & _GlossyEnvironmentCubeMap variants for FM27 stadiums!
        rendererData.renderingMode = RenderingMode.ForwardPlus;
        EditorUtility.SetDirty(rendererData);

        var urpAsset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(urpAssetPath);
        if (urpAsset == null)
        {
            urpAsset = UniversalRenderPipelineAsset.Create(rendererData);
            AssetDatabase.CreateAsset(urpAsset, urpAssetPath);
        }

        urpAsset.supportsHDR = true;
        urpAsset.shadowDistance = 50f;
        urpAsset.shadowCascadeCount = 4;

        // Enable FM27 lighting/probe/reflection shader features so URP does NOT strip ambient/reflection/Forward+ lighting
        var so = new SerializedObject(urpAsset);
        var propAddShadows = so.FindProperty("m_AdditionalLightShadowsSupported");
        if (propAddShadows != null) propAddShadows.boolValue = true;
        var propReflBlend = so.FindProperty("m_ReflectionProbeBlending");
        if (propReflBlend != null) propReflBlend.boolValue = true;
        var propReflBox = so.FindProperty("m_ReflectionProbeBoxProjection");
        if (propReflBox != null) propReflBox.boolValue = true;
        var propSoftShadows = so.FindProperty("m_SoftShadowsSupported");
        if (propSoftShadows != null) propSoftShadows.boolValue = true;
        var propFpPrefilter = so.FindProperty("m_PrefilteringModeForwardPlus");
        if (propFpPrefilter != null) propFpPrefilter.intValue = 1;
        so.ApplyModifiedPropertiesWithoutUndo();
        EditorUtility.SetDirty(urpAsset);

        AssetDatabase.SaveAssets();
        AssetDatabase.Refresh();
        urpAsset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(urpAssetPath);

        GraphicsSettings.defaultRenderPipeline = urpAsset;
        QualitySettings.renderPipeline = urpAsset;
        for (int q = 0; q < QualitySettings.names.Length; q++)
        {
            QualitySettings.SetQualityLevel(q, false);
            QualitySettings.renderPipeline = urpAsset;
        }
        PlayerSettings.colorSpace = ColorSpace.Linear;
        AssetDatabase.SaveAssets();
        Debug.Log($"[FMMascotBuilder] Active RenderPipeline: {GraphicsSettings.defaultRenderPipeline?.name ?? "NULL"} (RenderingMode={rendererData.renderingMode}) | ColorSpace: {PlayerSettings.colorSpace}");
    }

    private static void EnsureAssetFolder(string folderPath)
    {
        if (AssetDatabase.IsValidFolder(folderPath)) return;
        string parent = Path.GetDirectoryName(folderPath).Replace("\\", "/");
        string leaf = Path.GetFileName(folderPath);
        if (!AssetDatabase.IsValidFolder(parent)) EnsureAssetFolder(parent);
        AssetDatabase.CreateFolder(parent, leaf);
    }

    private static string SanitizeName(string raw)
    {
        var sb = new StringBuilder();
        foreach (char c in raw.ToLowerInvariant())
            sb.Append((char.IsLetterOrDigit(c) || c == '_') ? c : '_');
        return sb.ToString();
    }

    private static List<object> GetList(Dictionary<string, object> d, string k)
        => (d != null && d.TryGetValue(k, out object v)) ? v as List<object> : null;
    private static string GetString(Dictionary<string, object> d, string k, string def)
        => (d != null && d.TryGetValue(k, out object v) && v is string s) ? s : def;
    private static int GetInt(Dictionary<string, object> d, string k, int def)
        => (d != null && d.TryGetValue(k, out object v) && v != null) ? Convert.ToInt32(v) : def;
    private static float GetFloat(Dictionary<string, object> d, string k, float def)
        => (d != null && d.TryGetValue(k, out object v) && v != null) ? ToFloat(v) : def;
    private static bool GetBool(Dictionary<string, object> d, string k, bool def)
        => (d != null && d.TryGetValue(k, out object v) && v is bool b) ? b : def;
    private static float ToFloat(object v) => Convert.ToSingle(v, CultureInfo.InvariantCulture);

    // Self-contained minimal JSON parser (zero external dependencies)
    private sealed class MiniJson
    {
        private readonly string _s;
        private int _i;
        private MiniJson(string s) { _s = s; }

        public static object Parse(string s) => new MiniJson(s).ReadValue();

        private void SkipWs()
        {
            while (_i < _s.Length && char.IsWhiteSpace(_s[_i])) _i++;
        }

        private object ReadValue()
        {
            SkipWs();
            if (_i >= _s.Length) return null;
            char c = _s[_i];
            if (c == '{') return ReadObject();
            if (c == '[') return ReadArray();
            if (c == '"') return ReadString();
            if (c == 't') { _i += 4; return true; }
            if (c == 'f') { _i += 5; return false; }
            if (c == 'n') { _i += 4; return null; }
            return ReadNumber();
        }

        private Dictionary<string, object> ReadObject()
        {
            var dict = new Dictionary<string, object>();
            _i++; // '{'
            while (true)
            {
                SkipWs();
                if (_s[_i] == '}') { _i++; return dict; }
                string key = ReadString();
                SkipWs();
                _i++; // ':'
                dict[key] = ReadValue();
                SkipWs();
                if (_s[_i] == ',') _i++;
            }
        }

        private List<object> ReadArray()
        {
            var list = new List<object>();
            _i++; // '['
            while (true)
            {
                SkipWs();
                if (_s[_i] == ']') { _i++; return list; }
                list.Add(ReadValue());
                SkipWs();
                if (_s[_i] == ',') _i++;
            }
        }

        private string ReadString()
        {
            _i++; // '"'
            var sb = new StringBuilder();
            while (_i < _s.Length)
            {
                char c = _s[_i++];
                if (c == '"') return sb.ToString();
                if (c == '\\')
                {
                    char e = _s[_i++];
                    switch (e)
                    {
                        case '"': sb.Append('"'); break;
                        case '\\': sb.Append('\\'); break;
                        case '/': sb.Append('/'); break;
                        case 'b': sb.Append('\b'); break;
                        case 'f': sb.Append('\f'); break;
                        case 'n': sb.Append('\n'); break;
                        case 'r': sb.Append('\r'); break;
                        case 't': sb.Append('\t'); break;
                        case 'u':
                            sb.Append((char)Convert.ToInt32(_s.Substring(_i, 4), 16));
                            _i += 4;
                            break;
                    }
                }
                else sb.Append(c);
            }
            return sb.ToString();
        }

        private double ReadNumber()
        {
            int start = _i;
            while (_i < _s.Length && "0123456789+-.eE".IndexOf(_s[_i]) >= 0) _i++;
            return double.Parse(_s.Substring(start, _i - start), CultureInfo.InvariantCulture);
        }
    }
}
