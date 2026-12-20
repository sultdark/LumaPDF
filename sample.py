"""Build the two original example pages and the Windows icon."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
import subprocess,struct
root=Path(__file__).parent.resolve()
app=root/'LumaPDF'
for font,name in [('Serif','georgia'),('Italic','georgiai'),('Sans','segoeui'),('Bold','seguisb')]:
    pdfmetrics.registerFont(TTFont(font,'C:/Windows/Fonts/'+name+'.ttf'))
C=lambda hx: HexColor('#'+hx)
ink='121212'
def label(x,y,msg,style='Sans',size=11,color=ink):
    c.setFillColor(C(color));c.setFont(style,size);c.drawString(x,y,msg)
def line(y):
    c.setLineWidth(.65);c.setStrokeColor(C('929292'));c.line(50,y,490,y)
def head(i,info):
    label(50,679,'L U M A    /    R E A D I N G   N O T E S','Bold',8)
    label(430,679,'0'+str(i)+'    /    02','Bold',9)
    line(666)
    line(55)
    label(50,35,info,'Sans',9)
    label(445,35,'Luma PDF','Bold',9)
def para(x,y,txt,width=440,size=13,lead=21):
    words=txt.split();row=''
    for word in words:
        if pdfmetrics.stringWidth((row+' '+word).strip(),'Serif',size)>width:
            label(x,y,row,'Serif',size);row='';y-=lead
        row=(row+' '+word).strip()
    if row:label(x,y,row,'Serif',size);y-=lead
    return y
def stars():
    import math
    c.saveState()
    rect=c.beginPath();rect.rect(50,415,440,107);c.clipPath(rect,stroke=0)
    c.setFillColor(C('21384B'));c.rect(50,415,440,107,stroke=0,fill=1)
    c.setFillColor(C('F8BA72'));c.circle(364,468,32,fill=1,stroke=0)
    for x,y,r in [(93,493,1),(183,488,.8),(283,502,1.3),(425,484,.8),(116,479,.55),(248,476,.6),(460,505,1.2),(155,508,1),(319,478,.7),(70,512,.5),(235,511,.9)]:
        c.setFillColor(C('FFEDCA'));c.circle(x,y,r,stroke=0,fill=1)
    for j,(color,yy,ampl,phase) in enumerate([('659DA4',458,13,0),('38797E',446,14,1.8),('1D515D',433,16,2.4),('142F41',421,12,4.7)]):
        p=c.beginPath();p.moveTo(46,390)
        for x in range(46,498,2):
            h=yy+ampl*math.sin(phase+x/58)+4.8*math.cos(x/31+phase*1.6)+2.5*math.sin(x/16+phase)
            p.lineTo(x,h)
        p.lineTo(498,390);p.close()
        c.setFillColor(C(color));c.drawPath(p,fill=1,stroke=0)
    c.restoreState()
c=Canvas(str(app/'reader'/'Welcome.pdf'),pagesize=(540,720),invariant=True)
c.setTitle('Reading after dark');c.setAuthor('Luma PDF')
c.bookmarkPage('one');c.addOutlineEntry('Reading after dark','one')
head(1,'Sample document    /    Select a line of text to copy it.')
label(50,605,'Reading after dark','Serif',36,'000000')
label(50,568,'A short test for your screen and the light in your room.','Italic',15)
stars()
para(50,378,'When the sun sets, the letters on a screen stay the same size, but the page can feel much brighter. Try reading this paragraph in Cream, then switch to Charcoal. Which one lets you follow the next line without losing your place?')
label(50,264,'Try a detail check','Bold',16)
para(50,235,'Compare 0.018 with 0.081. Check the minus sign in −4.2 and the small 2 in CO₂. If those details are hard to see, zoom in before you change the colors again.')
line(146)
label(50,118,'Open a paper of your own','Bold',13)
para(50,96,'Press Ctrl + O or drop a PDF into this window. Press 0 to switch between the original page and your chosen colors.',440,11.3,17)
c.showPage()
c.bookmarkPage('two');c.addOutlineEntry('Checking a chart','two')
head(2,'Sample document    /    All numbers on this page are illustrative.')
label(50,605,'Checking a chart','Serif',35,'000000')
para(50,562,'When comparing figures in a research paper, switch back to Normal to check the original colors. Reading filters can change the appearance of a line, a shaded region or a photograph.')
label(50,465,'Example electricity demand','Bold',16)
label(50,443,'Power in megawatts (MW)','Sans',10)
for x,msg,col in [(340,'Weekday','146E87'),(422,'Weekend','D57535')]:
    c.setFillColor(C(col));c.circle(x,447,3.8,stroke=0,fill=1);label(x+9,443,msg,'Sans',10)
for v in [0,20,40,60,80,100]:
    y=263+v*1.52
    c.setStrokeColor(C('B7B7B7'));c.setLineWidth(.4);c.line(83,y,485,y)
    label(50,y-3,str(v),'Sans',9)
for i,t in enumerate(['00:00','04:00','08:00','12:00','16:00','20:00','24:00']):label(74+65*i,244,t,'Sans',9)
for values,col in [([46,32,62,70,80,93,46],'146E87'),([37,28,40,66,73,81,37],'D57535')]:
    c.setStrokeColor(C(col));c.setFillColor(C(col));c.setLineWidth(2)
    for i,v in enumerate(values):
        x=85+65*i;y=263+v*1.52
        if i:c.line(px,py,x,y)
        c.circle(x,y,3.1,fill=1,stroke=0);px,py=x,y
label(50,193,'A quick comparison','Bold',16)
para(50,165,'Both curves peak at 20:00. The weekday peak is 93 MW, compared with 81 MW on the weekend. Press 0 to compare the line colors, then press it again to return to your reading mode.')
c.showPage();c.save()
c=Canvas(str(root/'icon.pdf'),pagesize=(64,64),invariant=True)
c.setFillColor(C('192328'));c.rect(0,0,64,64,stroke=0,fill=1)
c.setFillColor(C('F3BD80'));c.circle(30,40,17,stroke=0,fill=1)
c.setFillColor(C('192328'));c.circle(38,46,16.3,stroke=0,fill=1)
for x,y in [(45,43),(52,52)]:
    path=c.beginPath();path.moveTo(x,y+5)
    for dx,dy in [(1.4,1.4),(5,0),(1.4,-1.4),(0,-5),(-1.4,-1.4),(-5,0),(-1.4,1.4)]:path.lineTo(x+dx,y+dy)
    path.close();c.setFillColor(C('F3BD80'));c.drawPath(path,stroke=0,fill=1)
for n in [0,1]:
    c.saveState()
    if n:c.translate(64,0);c.scale(-1,1)
    p=c.beginPath();p.moveTo(6,29);p.curveTo(15,29,25,26,30.5,20);p.lineTo(30.5,6);p.curveTo(24,12,14,14,6,14);p.close()
    c.setLineWidth(2);c.setStrokeColor(C('192328'));c.setFillColor(C(['F7ECDC','F3BD80'][n]));c.drawPath(p,fill=1,stroke=1);c.restoreState()
c.save()
sizes=[16,24,32,48,64,128,256];data=b'';hdr=struct.pack('<HHH',0,1,len(sizes))
for s in sizes:
    subprocess.run(['pdftoppm','-png','-scale-to',str(s),'-singlefile',str(root/'icon.pdf'),str(root/'icon')],check=True)
    b=(root/'icon.png').read_bytes()
    hdr+=struct.pack('<BBBBHHII',s%256,s%256,0,0,1,24,len(b),6+16*len(sizes)+len(data))
    data+=b
(root/'Luma.ico').write_bytes(hdr+data)
