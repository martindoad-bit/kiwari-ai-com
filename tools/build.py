import json
d=json.load(open('./read.json'))['books'][0]['eps']
open('../sample/story.js','w').write('// 由 read.json 生成。kana 空格假名，ruby 汉字版带注音，zh 中文，a/b 这句在录音里的起止秒\nwindow.STORY='+json.dumps(d,ensure_ascii=False,indent=1)+'\n')
