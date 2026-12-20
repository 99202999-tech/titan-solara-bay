// TITAN • Editor entry point. The scene and player are generated from source,
// keeping user preferences, local paths and sign-in state out of the archive.
using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using System.IO;

public static class StudioBuilder
{
    public static void Build()
    {
        if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL))
            throw new InvalidOperationException("Web Build Support is required");
        PlayerSettings.companyName = "Solara Bay";
        PlayerSettings.productName = "TITAN • Radio Horizonte";
        PlayerSettings.bundleVersion = "1.1";
        PlayerSettings.runInBackground = false;
        PlayerSettings.colorSpace = ColorSpace.Gamma;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.dataCaching = false;
        PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
        PlayerSettings.WebGL.initialMemorySize = 48;
        PlayerSettings.WebGL.maximumMemorySize = 256;
        PlayerSettings.WebGL.threadsSupport = false;
        PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.WebGL,false);
        PlayerSettings.SetGraphicsAPIs(BuildTarget.WebGL,new [] {GraphicsDeviceType.OpenGLES3});
        PlayerSettings.stripEngineCode = true;
        PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL,ManagedStrippingLevel.High);
        PlayerSettings.SetIl2CppCodeGeneration(NamedBuildTarget.WebGL,Il2CppCodeGeneration.OptimizeSize);
        PlayerSettings.SplashScreen.show = false;
        EditorUserBuildSettings.development = false;
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var room = new GameObject("Horizonte");
        var lens = room.AddComponent<Camera>();
        lens.clearFlags=CameraClearFlags.SolidColor;
        lens.backgroundColor=new Color(.025f,.043f,.069f);
        lens.allowHDR=false;
        lens.nearClipPlane=.018f;
        lens.farClipPlane=14;
        room.AddComponent<Faro>();
        var path = "Assets/Studio.unity";
        EditorSceneManager.SaveScene(scene, path);
        AssetDatabase.SaveAssets();
        Debug.Log("TITAN loading WebGL build target");
        var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions {
           scenes = new [] {path}, target=BuildTarget.WebGL, options=BuildOptions.None, locationPathName="Web"
        });
        var surface=AssetDatabase.LoadAssetAtPath<Shader>("Assets/Resources/Studio.shader");
        if(surface==null||ShaderUtil.ShaderHasError(surface))
           throw new Exception("TITAN studio shader did not compile");
        Debug.Log("TITAN build result "+report.summary.result+" / bytes "+report.summary.totalSize);
        if(report.summary.result!=BuildResult.Succeeded)
           throw new Exception("Studio Web build failed. Inspect the Editor log.");
    }
}

