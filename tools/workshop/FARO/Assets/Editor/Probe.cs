using UnityEditor;
using UnityEngine;
public static class Probe {
  public static void Check(){
    bool web=BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL,BuildTarget.WebGL);
    Debug.Log("TITAN Studio · Unity "+Application.unityVersion+" web "+web+" target "+EditorUserBuildSettings.activeBuildTarget);
    if(!web)throw new System.Exception("Web build target unavailable");
  }
}
