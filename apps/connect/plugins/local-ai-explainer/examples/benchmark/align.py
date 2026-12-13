import sys, json, time, os, re, difflib, whisper, torch
torch.set_num_threads(2)
model = whisper.load_model('tiny.en',download_root='../alignment',device='cpu')
def clean(word):
    return re.sub(r'[^a-z0-9]','',word.lower())
for j in range(13):
    path=str(j)+'.json'
    if os.path.exists(str(j)+'.words.json'):continue
    while not os.path.isfile(path):time.sleep(4)
    words=[]
    offset=0
    for i,s in enumerate(json.load(open(path))['scenes']):
        file='audio%d/%d.wav'%(j,i)
        out=model.transcribe(file,language='en',word_timestamps=True,fp16=False,temperature=0,condition_on_previous_text=False)
        audio=[w for seg in out['segments'] for w in seg['words']]
        script=s['narration'].split()
        anchors={0:0,len(script):s['frames']/60-.15}
        for l,r,n in difflib.SequenceMatcher(None,list(map(clean,script)),[clean(w['word']) for w in audio],autojunk=False).get_matching_blocks():
            for q in range(n):anchors[l+q]=audio[r+q]['start']
        for k,word in enumerate(script):
            left=max(v for v in anchors if v<=k)
            right=min(v for v in anchors if v>k)
            sec=anchors[left]+(anchors[right]-anchors[left])*(k-left)/(right-left)
            words.append([round(offset+sec,3),word,i])
        offset+=s['frames']/60
        print(j,i,len(anchors),len(script),flush=True)
    json.dump(words,open(str(j)+'.words.json','w'))
