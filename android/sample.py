"""Make a phone-sized, two-page tutorial with selectable text and a vector plot."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor


def create(path):
    c = Canvas(str(path), pagesize=(360, 540), invariant=True)
    c.setTitle("Reading after dark")
    c.setAuthor("Luma PDF")
    def text(x, y, value, font="Times-Roman", size=15, color="#101820"):
        c.setFillColor(HexColor(color))
        c.setFont(font, size)
        c.drawString(x, y, value)

    def label(y, value):
        text(24, y, value, "Helvetica-Bold", 15)

    def paragraph(y, lines):
        for i, line in enumerate(lines):
            text(24, y-i*20, line)

    def head(page, title, caption):
        text(24, 509, "L U M A    /    R E A D I N G   N O T E S", "Helvetica-Bold", 8)
        text(300, 509, "0%d  /  02" % page, "Helvetica-Bold", 8)
        c.setLineWidth(.6)
        c.line(24, 498, 336, 498)
        text(24, 457, title, "Times-Roman", 31)
        text(24, 432, caption, "Times-Italic", 14)
        c.line(24, 44, 336, 44)

    head(1, "Reading after dark", "A quick way to find the right colors for your screen.")
    # A compact twilight landscape inspired by the desktop sample.
    c.setFillColor(HexColor("#233849"))
    c.rect(24, 294, 312, 115, fill=1, stroke=0)
    c.setFillColor(HexColor("#fac283"))
    c.circle(240, 358, 26, fill=1, stroke=0)
    c.setFillColor(HexColor("#fbead0"))
    for x, y, r in [(52,376,1),(102,392,.6),(176,388,1.3),(80,358,.8),(283,378,1.3),
                    (148,365,.9),(315,390,.6),(202,370,.6),(66,397,.6),(258,394,.9)]:
        c.circle(x,y,r,fill=1,stroke=0)
    for color, left, mid, right, high in [
            ("#699ea4",347,317,347,368), ("#33777e",334,351,329,309),
            ("#1e555e",311,316,331,354), ("#102d40",313,298,303,328)]:
        p = c.beginPath()
        p.moveTo(24,294)
        p.lineTo(24,left)
        p.curveTo(80,high,107,mid,181,mid)
        p.curveTo(245,mid,265,high,336,right)
        p.lineTo(336,294)
        p.close()
        c.setFillColor(HexColor(color))
        c.drawPath(p, fill=1, stroke=0)
    paragraph(265, [
        "When the sun sets, the letters stay the same size,",
        "but the page can feel much brighter. Tap Aa and",
        "switch from Cream to Charcoal. Which one helps",
        "you follow the next line without losing your place?"
    ])
    label(169, "Keep a thought beside the text")
    paragraph(145, [
        "Tap a line number or long-press a few words.",
        "Write a note and tap Save. In Notes, tap the line",
        "reference to jump back to your passage."
    ])
    text(24, 66, "Pinch to zoom. Tap Open PDF to read your own paper.", "Helvetica", 12)
    text(24, 24, "Luma PDF    /    Created by Sult", "Helvetica", 10)
    c.showPage()
    head(2, "Checking a chart", "What changes when the lights go on?")
    paragraph(394, [
        "These two days have the same evening peak time.",
        "Can you find the difference in peak demand?"
    ])
    label(336, "Electricity demand (MW)")
    for level in range(0,101,25):
        y = 172 + level*1.28
        c.setStrokeColor(HexColor("#B4B4B4"))
        c.line(52,y,336,y)
        text(24,y-3,str(level),"Helvetica",10)
    for i, hour in enumerate(["00","04","08","12","16","20","24"]):
        text(45+i*46,y=154,value=hour,font="Helvetica",size=10)
    for k,(series,color,values) in enumerate([
            ("Weekday","#126780",[46,32,62,70,80,93,46]),
            ("Weekend","#C65B26",[37,28,40,66,73,81,37])]):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(2)
        text(185+k*84,314,series,"Helvetica-Bold",11,color)
        for i,v in enumerate(values):
            x,y = 52+i*46,172+v*1.28
            if i:
                c.line(px,py,x,y)
            c.circle(x,y,2.7,fill=1,stroke=0)
            px,py = x,y
    paragraph(116, [
        "Both days peak at 20:00. The weekday peak is",
        "93 MW and the weekend peak is 81 MW. Choose",
        "Normal in Aa to check the original chart colors."
    ])
    text(24,24,"Sample data    /    All numbers are illustrative.","Helvetica",10)
    c.showPage()
    c.save()
