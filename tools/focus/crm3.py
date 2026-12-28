import openpyxl,json,collections
C=collections.Counter
def rows(f,t):
    wb=openpyxl.load_workbook(f,read_only=True,data_only=True); return [list(r) for r in wb[t].iter_rows(values_only=True)]
def tab(f,t,hr):
    R=rows(f,t); H=[str(x) for x in R[hr]]; return [dict(zip(H,r)) for r in R[hr+1:] if any(x not in (None,'') for x in r)]
out={}
out['fu']=tab('surg.xlsx','Follow up by Account · Nhật ký',0)
out['opp']=tab('dent.xlsx','CƠ HỘI THẦU · MUA SẮM',0)
out['ws']=[d for d in tab('surg.xlsx','6. WEEKLY REPORT',2) if str(d.get('Start date'))[:10]>='2026-09-01']
out['wd']=[d for d in tab('dent.xlsx','6. WEEKLY REPORT',2) if str(d.get('Start date'))[:10]>='2026-09-01']
R=rows('surg.xlsx','1. CUSTOMER CODE'); print([ [str(x)[:30] for x in r if x] for r in R[:6]])
R2=rows('dent.xlsx','1. CUSTOMER CODE'); print([ [str(x)[:30] for x in r if x] for r in R2[:6]])
out['cs']=R; out['cd']=R2; out['mb']=rows('kho.xlsx','Mã bệnh viện')
out['nk']=tab('surg.xlsx','Follow up by Account',0)
json.dump(out,open('crm.json','w'),default=str,ensure_ascii=False)
fu=out['fu']; L={}
for d in fu: L[d['Mã theo dõi']]=d
print('gói Surgical',len(L),C((d['PIC phụ trách địa bàn'],d['Giai đoạn']) for d in L.values()))
print('lần ghi theo người/tháng',C((d['PIC'],str(d['Thời gian cập nhật'])[:7]) for d in fu)); print(C(d['Nguồn'] for d in fu))
O={}
for d in out['opp']: O[d['ID']]=d
print('cơ hội Dental',len(O),C((d['PIC'],d['Giai đoạn']) for d in O.values())); print(C((d['PIC'],str(d['Cập nhật lúc'])[:10]) for d in out['opp']))
for k in('ws','wd'):
    print(k,C((d['Sales PIC'],str(d['Start date'])[:7],d['Task Status']) for d in out[k] if d['Type action']=='Visiting').most_common(60))
