using UnityEngine;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Globalization;
using System.Text;

// A complete self-contained interactive instrument. Unity owns the transport,
// signal and puzzle state. HTML supplies accessible, rebindable controls.
public sealed class Faro : MonoBehaviour {
    #if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern void StudioOut(int kind,float value,float extra);
    #else
    static void StudioOut(int kind,float value,float extra) {}
    #endif

    static readonly float[,] targets={
        { .216f,.587f,.857f }, { .117f,.472f,.733f }, { .314f,.668f,.912f }
    };
    static readonly Color32[] keyColors={
        new Color32(236,210,157,255), new Color32(42,199,187,255), new Color32(237,84,54,255)
    };
    readonly Dictionary<string,Mesh> meshes=new Dictionary<string,Mesh>();
    readonly Transform[] reel=new Transform[2], needles=new Transform[2];
    Camera lens;
    Material finish;
    Transform table;
    float cursor=0,move=0,clock=0,lockTime=0,reportAt=0,yaw=-.29f,targetYaw=0,pitch=.24f,targetPitch=.107f,range=1.28f,targetRange=.86f;
    int channel=0,found=0;
    bool running=false;

    void Awake(){
        Application.targetFrameRate=60;
        Application.runInBackground=false;
        QualitySettings.vSyncCount=0;
        #if UNITY_WEBGL && !UNITY_EDITOR
        WebGLInput.captureAllKeyboardInput=false;
        #endif
        lens=GetComponent<Camera>();
        lens.fieldOfView=39;
        finish=new Material(Resources.Load<Shader>("Studio"));
        using(var reader=new BinaryReader(new MemoryStream(Resources.Load<TextAsset>("Faro").bytes))){
           if(reader.ReadUInt32()!=0x485a4e54)throw new InvalidDataException("Faro");
           int parts=reader.ReadInt32();
           for(int i=0;i<parts;i++){
              string name=Encoding.UTF8.GetString(reader.ReadBytes(reader.ReadInt32()));
              meshes.Add(name,ReadPart(reader,name));
           }
        }
        table=new GameObject("Studio").transform;
        Place("recorder",Vector3.zero);
        var microphone=Place("mic",new Vector3(.35f,0,-.015f));
        microphone.localEulerAngles=new Vector3(0,23,0);
        for(int i=0;i<2;i++){
           int s=i==0?-1:1;
           reel[i]=Place("spool",new Vector3(s*.112f,.217f,-.105f));
           needles[i]=Place("vu",new Vector3(-.145f+s*.031f,.041f,-.102f));
        }
        Surface("Werkblad",new Vector3(0,-.02f,.15f),new Vector3(2,.04f,1.3f),new Color32(153,81,56,255),34);
        Surface("Mengwand",new Vector3(0,.3f,.6f),new Vector3(2,1.8f,.14f),new Color32(22,33,48,255),10);
        for(int i=-15;i<=15;i++){
           Surface("Akoestisch paneel",new Vector3(.058f*i,.37f,.50f),new Vector3(.035f,1.15f,.05f),
              new Color32((byte)(i%2==0?38:29),47,61,255),10);
        }
        for(int i=0;i<8;i++){
            int side=i<4?-1:1;
            var col=keyColors[(i+2)%3];
            Surface("Signaalstrook",new Vector3(side*(.24f+.077f*(i%4)),.187f,.45f),
                    new Vector3(.055f,.006f,.009f),col,4);
        }
        FinishRoom();
        PositionCamera(.1f);
        StudioOut(0,1,channel);
    }
    Mesh ReadPart(BinaryReader b,string name){
        int n=b.ReadInt32(),count=b.ReadInt32();
        var vertices=new Vector3[n];var normals=new Vector3[n];
        var colors=new Color32[n];var uv=new Vector2[n];
        for(int i=0;i<n;i++){
            vertices[i]=new Vector3(b.ReadSingle(),b.ReadSingle(),-b.ReadSingle());
            normals[i]=new Vector3(b.ReadSByte()/127f,b.ReadSByte()/127f,-b.ReadSByte()/127f).normalized;
            float ao=b.ReadSByte()/127f;
            colors[i]=new Color32(b.ReadByte(),b.ReadByte(),b.ReadByte(),255);
            int kind=b.ReadByte();uv[i]=new Vector2(kind,ao);
            b.ReadSingle();b.ReadSingle();
        }
        int[] indices=new int[count];
        for(int i=0;i<count;i++)indices[i]=b.ReadInt32();
        var mesh=new Mesh{name=name,vertices=vertices,normals=normals,colors32=colors,uv=uv,triangles=indices};
        mesh.RecalculateBounds();mesh.UploadMeshData(true);
        return mesh;
    }
    Transform Place(string name,Vector3 position){
        var part=new GameObject(name);
        part.transform.SetParent(table,false);part.transform.localPosition=position;
        part.AddComponent<MeshFilter>().sharedMesh=meshes[name];
        part.AddComponent<MeshRenderer>().sharedMaterial=finish;
        return part.transform;
    }
    // Batch the acoustic wall, desk and coloured trim into one static mesh.
    // Unity can then strip all colliders from this build.
    readonly List<Vector3> corners=new List<Vector3>(),directions=new List<Vector3>();
    readonly List<Vector2> surfaces=new List<Vector2>();
    readonly List<Color32> tints=new List<Color32>();
    readonly List<int> faces=new List<int>();
    void Surface(string name,Vector3 position,Vector3 size,Color32 tint,int kind){
        var axis=new Vector3[]{Vector3.right,Vector3.up,Vector3.forward};
        for(int i=0;i<3;i++){
           Vector3 a=axis[i],u=axis[(i+1)%3],v=axis[(i+2)%3];
           for(int s=-1;s<=1;s+=2){
               int first=corners.Count;
               foreach(var z in new []{-1,1}){
                 foreach(var x in new []{-1,1}){
                   corners.Add(position+Vector3.Scale(.5f*size,s*a+s*x*u+z*v));
                   directions.Add(s*a);surfaces.Add(new Vector2(kind,1));tints.Add(tint);
                 }
               }
               foreach(int n in new []{0,1,3,3,2,0})faces.Add(first+n);
           }
        }
    }
    void FinishRoom(){
        var m=new Mesh{name="Studio"};
        m.SetVertices(corners);m.SetNormals(directions);m.SetColors(tints);
        m.SetUVs(0,surfaces);m.SetTriangles(faces,0);m.UploadMeshData(true);
        meshes.Add(m.name,m);
        Place("Studio",Vector3.zero);
    }
    static float Number(string s){
        float.TryParse(s,NumberStyles.Float,CultureInfo.InvariantCulture,out float v);
        return float.IsNaN(v)||float.IsInfinity(v)?0:v;
    }
    // Called with UnityInstance.SendMessage('Horizonte','Control',command).
    public void Control(string command){
        var parts=command.Split(':');
        float n=parts.Length>1?Number(parts[1]):0;
        switch(parts[0]){
          case "load":
             channel=Mathf.Clamp((int)n,0,2);found=0;cursor=0;move=0;lockTime=0;running=false;reportAt=0;break;
          case "play":running=n>0;break;
          case "turn":move=Mathf.Clamp(n,-1,1);running=false;break;
          case "seek":cursor=Mathf.Clamp01(n);running=false;break;
          case "zoom":targetRange=Mathf.Clamp(n,.47f,1.46f);break;
          case "pan":
             targetYaw=Mathf.Clamp(n,-1.03f,1.03f);
             if(parts.Length>2)targetPitch=Mathf.Clamp(Number(parts[2]),-.07f,.79f);
             break;
          case "reset":targetYaw=0;targetPitch=.107f;targetRange=.86f;break;
          case "mark":
             if(found>=3)break;
             if(Mathf.Abs(cursor-targets[channel,found])<.033f){
                cursor=targets[channel,found];found++;running=false;move=0;
                lockTime=.8f;StudioOut(2,found,cursor);
             }else StudioOut(3,cursor,targets[channel,found]>cursor?1:-1);
             break;
        }
        reportAt=0;
    }
    void PositionCamera(float dt){
        float a=1-Mathf.Exp(-dt*6.2f);
        range=Mathf.Lerp(range,targetRange,a);
        yaw=Mathf.Lerp(yaw,targetYaw,a);
        pitch=Mathf.Lerp(pitch,targetPitch,a);
        Vector3 subject=new Vector3(0,.183f,-.067f);
        float radius=range*Mathf.Clamp(1.35f/Mathf.Max(.35f,lens.aspect),1,2.1f);
        transform.position=subject+new Vector3(Mathf.Sin(yaw)*Mathf.Cos(pitch),Mathf.Sin(pitch),-Mathf.Cos(yaw)*Mathf.Cos(pitch))*radius;
        transform.LookAt(subject);
    }
    void Update(){
        float dt=Mathf.Min(.1f,Time.unscaledDeltaTime);
        clock+=dt;lockTime=Mathf.Max(0,lockTime-dt);
        if(found<3){
          cursor=Mathf.Clamp01(cursor+dt*(move*.22f+(running?1f/17f:0)));
          if(cursor>=1&&running){running=false;StudioOut(4,1,0);}
        }
        float error=found<3?Mathf.Abs(cursor-targets[channel,found]):1;
        float strength=Mathf.Exp(-error*error*272f);
        float level=.19f+.74f*strength+Mathf.Sin(clock*11.4f)*.06f+Mathf.Sin(clock*22.2f)*.032f;
        if(!running&&move==0)level*=.77f;
        if(lockTime>0||found==3)level=.81f+.074f*Mathf.Sin(clock*9);
        finish.SetFloat("_Meter",level);
        reel[0].localRotation=Quaternion.AngleAxis(-cursor*(1870+470*cursor),Vector3.forward);
        reel[1].localRotation=Quaternion.AngleAxis(47-cursor*(2920-470*cursor),Vector3.forward);
        for(int i=0;i<2;i++)
            needles[i].localRotation=Quaternion.AngleAxis(38-76*level+Mathf.Sin(clock*18+i*2)*2.1f,Vector3.forward);
        PositionCamera(dt);
        if((reportAt-=dt)<=0){reportAt=1f/24;StudioOut(1,cursor,strength);}
    }
    void OnDestroy(){
       foreach(var mesh in meshes.Values)Destroy(mesh);
       if(finish)Destroy(finish);
    }
}

