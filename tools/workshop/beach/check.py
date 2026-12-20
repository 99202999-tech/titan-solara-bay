import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'tools'/'blender'))
from atelier import reset,export
from beach_terrace import terrace_models
from beach_bathing import sunshade,frame,folded,lounge,deck_sling
from beach_belongings import belonging_models
reset()
models=terrace_models()+[sunshade(),frame(),folded(),lounge(),deck_sling()]+belonging_models()
export('beach.glb',models,uv=True)
