# 웹 말판(index.html)을 앱용으로 바꾼다: 인터넷 없이, 안드로이드 음성으로, 구형 웹뷰에서도
import re,subprocess,pathlib
d=pathlib.Path(__file__).parent;s=(d.parent/'index.html').read_text()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a);s=s.replace(a,b)
s=re.sub(r'<link rel="stylesheet"[^>]*>\n','',s)
s=re.sub(r'light-dark\(([^,]+),[^)]+\)',r'\1',s)
r('color-scheme:light dark;','')
r(':root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}\n','')
s=re.sub(r'font-size:clamp\(([^,]+),([^,]+),([^)]+)\)',r'font-size:\2;font-size:clamp(\1,\2,\3)',s)
i=s.index('const talk=');j=s.index('\n',i)
s=s[:i]+"const talk=t=>{last=t;Native.speak(t.replace('/',', '))};"+s[j:]
i=s.index('if(!self.speechSynthesis)');j=s.index('\n',i)
s=s[:i]+"window.noVoice=()=>{window.noVoice=null;$('tip').textContent='한국어 음성이 없어 소리가 나지 않습니다. 태블릿 설정에서 \"텍스트 음성 변환\"을 찾아 한국어 음성을 설치한 뒤 앱을 다시 열어 주세요. '+$('tip').textContent};if(Native.missing())window.noVoice();"+s[j:]
s=s.replace('self.speechSynthesis?.cancel()','Native.stop()')
i=s.index('<script>')+8;j=s.index('</script>')
js=subprocess.run(['npx','--yes','esbuild@0.25.0','--target=chrome57','--charset=utf8'],input=s[i:j],text=True,capture_output=True,check=True).stdout
s=s[:i]+js+s[j:]
r('}\n</script>','  Native.ready();\n}\n</script>')
assert 'speechSynthesis' not in s and 'http' not in s
(d/'assets').mkdir(exist_ok=True)
(d/'assets/index.html').write_text(s)
