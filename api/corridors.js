// Only return fields used by the dashboard. Never forward the raw workbook.
function parseCSV(s) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i=0;i<s.length;i++) {
    const c=s[i]
    if(c==='"'){
      if(quoted && s[i+1]==='"'){cell+='"'; i++}
      else quoted=!quoted
    } else if(!quoted && (c===',' || c==='\n')){
      row.push(cell.trim()); cell=''
      if(c==='\n'){rows.push(row);row=[]}
    } else cell+=c
  }
  if(quoted) throw Error('CSV')
  if(row.length || cell) rows.push([...row,cell.trim()])
  return rows
}
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  if(req.method!=='GET') return res.status(405).end()
  try {
    const response=await fetch('https://docs.google.com/spreadsheets/d/17SiV8ruFRfGDvLZJsgBAgEJ0DBV-_q8iBPNmBlxasjw/export?format=csv&gid=1017766078',{signal:AbortSignal.timeout(14000)})
    if(!response.ok) throw Error('download')
    const rows=parseCSV(await response.text())
    const start=rows.findIndex(r=>r[1]==='行政區' && r[2]==='案名' && r[5]==='執行進度')
    const end=rows.findIndex(r=>r[5]==='行政區' && r[6]==='各區錄案數')
    if(start<0 || end<=start || rows[start][18]!=='候車亭雨遮有Y') throw Error('columns')
    const items=rows.slice(start+1,end).filter(r=>r[1]||r[2]).map(r=>[1,2,3,4,5,6,8,9,10,11,14,15,17,18].map(i=>r[i]||''))
    const areas=rows.slice(end+1,end+14).map(r=>[r[5],Number(r[13]),Number(r[10])])
    if(items.length!==Number(rows[0][1]) || areas.reduce((n,r)=>n+r[1],0)!==Number(rows[0][5]) || areas.reduce((n,r)=>n+r[2],0)!==Number(rows[1][4])) throw Error('totals')
    return res.json({items,areas})
  } catch {return res.status(502).json({error:'無法取得完整總表，請檢查試算表權限、欄位與合計。'})}
}
