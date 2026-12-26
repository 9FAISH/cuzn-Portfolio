"""Write intrinsic sizes of every artwork file, used for layout without shifts."""
import json
from pathlib import Path
from PIL import Image
S=Path(__file__).resolve().parent.parent
json.dump({p.stem:list(Image.open(p).size) for p in sorted((S/'public/art').glob('*.webp'))},open(S/'src/content/art-sizes.json','w'),separators=(',',':'))
