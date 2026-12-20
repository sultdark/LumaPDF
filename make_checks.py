from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from pypdf import PdfReader, PdfWriter
base=Path(__file__).parent.resolve()
doc=Canvas(str(base/'long.pdf'),pagesize=(595,842))
for n in range(1,51):
    doc.setFont('Helvetica',18)
    doc.drawString(40,770,'Page %s on wind generation and solar output'%n)
    doc.setFont('Helvetica',12)
    doc.drawString(40,699,'There is an interesting graph below.')
    doc.setFillColorRGB(.3,.4,.8)
    doc.rect(45,200,30,420,stroke=0,fill=1)
    if n==49:doc.drawString(120,670,'ZEBRA')
    doc.showPage()
doc.save()
src=PdfReader(base/'LumaPDF'/'reader'/'Welcome.pdf')
w=PdfWriter()
w.append(src)
w.encrypt("sun")
w.write(str(base/'locked.pdf'))
