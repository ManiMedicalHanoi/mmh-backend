import openpyxl,sys,collections,json
wb=openpyxl.load_workbook(sys.argv[1],read_only=True,data_only=True)
print([ (s.title,s.max_row) for s in wb.worksheets])
ws=wb['Bệnh viện × sản phẩm']
R=[list(r) for r in ws.iter_rows(values_only=True)]
hi=next(i for i,r in enumerate(R[:10]) if r and 'Mức độ ưu tiên' in [str(x) for x in r])
H=[str(x) for x in R[hi]]; print(hi,len(R),H)
D=[dict(zip(H,r)) for r in R[hi+1:] if r and any(r)]
json.dump(D,open(sys.argv[2],'w'),default=str,ensure_ascii=False)
C=collections.Counter
print(C(d['Chuyên khoa'] for d in D)); print(C(d['Mức độ ưu tiên'] for d in D)); print(C(d['Nhóm khách hàng'] for d in D)); print(C(d['PIC phụ trách'] for d in D))
for cn in ('Nhãn','Nha'): pass
