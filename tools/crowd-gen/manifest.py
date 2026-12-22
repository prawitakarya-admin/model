# Writes public/models/people/crowdManifest.json from specs + per-character build stats + the three.js check.
# Run from repo root: python3 tools/crowd-gen/manifest.py <char_build_dir> <three_check.json>
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from specs import CHARS, PROPS, SCENES
bd, tc = sys.argv[1], json.load(open(sys.argv[2]))
def actor(cid):
    c = CHARS[cid]; st = json.load(open(f'{bd}/{cid}.json')); chk = tc[f'{cid}.glb']
    top = max(v['top'] for v in chk['clips'].values())
    a = dict(id=cid, glbPath=f'/models/people/{cid}.glb', role=c['role'], clips=list(chk['clips']), heightM=c['h'], bboxTopM=round(top, 2),
             walkSpeedMps=0 if c.get('seated') else st['walk_speed'])
    p = c.get('prop')
    if p and c.get('seated'):
        a['attachedProp'] = dict(glbPath=f'/models/props/{p}.glb', offset=[0, 0, round(-PROPS[p]['seat_z'], 3)])
    elif p:
        off = round(st['grip_forward_m'] - PROPS[p]['grip']['z'], 3)
        a['attachedProp'] = dict(glbPath=f'/models/props/{p}.glb', offset=[0, 0, off])
        if c.get('carries'):
            a['attachedProp']['seatedCharacter'] = dict(glbPath=f"/models/people/{c['carries']}.glb", offset=[0, 0, PROPS[p]['seat_z']])
    return a
m = {'$schema': 'crowd-manifest/v1', 'units': 'metres, Y-up, characters face +Z, feet at y=0; offsets are in the actor local frame',
     'codec': 'EXT_meshopt_compression', 'scenes': {k: [actor(c) for c in v] for k, v in SCENES.items()}}
json.dump(m, open('public/models/people/crowdManifest.json', 'w'), indent=2)
print('manifest ok', sum(len(v) for v in m['scenes'].values()), 'actors')
