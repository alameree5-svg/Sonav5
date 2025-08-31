
const express=require('express');
const session=require('express-session');
const SQLiteStore=require('connect-sqlite3')(session);
const path=require('path');
const bodyParser=require('body-parser');
const bcrypt=require('bcrypt');
const PDFDocument=require('pdfkit');
const fs=require('fs');

const multer=require('multer');
const upload=multer({dest: path.join(__dirname,'uploads')});

const {dbInit,db,all,get,run,DATA_DIR} = require('./src/db');

const app=express();
const PORT=process.env.PORT||3000;

// i18n (basic keys used in UI)
const I18N={
  ar:{
    nav_dashboard:"الرئيسية", nav_temp:"العقود المؤقتة", nav_perm:"العقود الدائمة", nav_trial:"عقود التجربة", nav_payments:"المدفوعات", nav_reports:"التقارير", nav_settings:"الإعدادات", nav_users:"المستخدمون", nav_logout:"خروج",
    dashboard:"لوحة التحكم", today_summary:"ملخص اليوم", today_payments_total:"إجمالي مدفوعات اليوم", today_contracts:"العقود المضافة اليوم", avg_per_contract:"متوسط قيمة العقد", near_expiry:"عقود قريبة الانتهاء (7 أيام)",
    last5:"آخر 5 عقود", overall_summary:"خلاصة عامة", total_amount:"إجمالي المدفوعات", contracts_total:"إجمالي عدد العقود",
    type:"النوع", contract_no:"رقم العقد", name:"الاسم", created_at:"تاريخ الإنشاء", ends_at:"ينتهي في", actions:"إجراءات", view:"عرض", edit:"تعديل",
    add_contract:"إضافة عقد", back_dashboard:"رجوع إلى لوحة التحكم", back_list:"رجوع إلى القائمة",
    add_temp:"إضافة عقد مؤقت", edit_temp:"تعديل عقد مؤقت",
    first_party:"الطرف الأول", employee_name:"اسم العامل", job_title:"المهنة", client_name:"اسم العميل", third_party:"الطرف الثالث", date_to:"تاريخ الانتهاء", contract_lang:"لغة العقد",
    special_terms:"الشروط الخاصة", can_edit:"يمكن التعديل", signatures:"التوقيعات", sign_first_party:"توقيع سونا للتوظيف", sign_second_party:"توقيع العميل", sign_employee:"توقيع الموظف", clear:"مسح", save_sign:"حفظ التوقيع", save:"حفظ",
    contract_type:"عقد", phone:"الهاتف", payments:"المدفوعات", payments_today:"مدفوعات اليوم", payment_method:"طريقة الدفع", amount:"المبلغ", note:"الوصف", add:"إضافة", desc:"الوصف", date:"التاريخ",
    reports:"التقارير", search_contracts:"بحث العقود", search:"بحث", search_placeholder:"رقم العقد / الهاتف / الاسم", totals_aed:"إجمالي المبالغ (درهم)", currency:"درهم", count:"عدد",
    users:"المستخدمون", username:"اسم المستخدم", password:"كلمة المرور", role:"الدور", add_user:"إضافة مستخدم",
    settings:"الإعدادات", brand_name:"الاسم التجاري", tax_enabled:"تفعيل الضريبة 5%", vat_percent:"نسبة الضريبة %", show_tax_number:"إظهار الرقم الضريبي", tax_number:"الرقم الضريبي", yes:"نعم", no:"لا"
  },
  en:{
    nav_dashboard:"Dashboard", nav_temp:"Temp Contracts", nav_perm:"Permanent Contracts", nav_trial:"Trial Contracts", nav_payments:"Payments", nav_reports:"Reports", nav_settings:"Settings", nav_users:"Users", nav_logout:"Logout",
    dashboard:"Dashboard", today_summary:"Today's Summary", today_payments_total:"Today's Payments Total", today_contracts:"Contracts Added Today", avg_per_contract:"Average per Contract", near_expiry:"Expiring within 7 days",
    last5:"Last 5 Contracts", overall_summary:"Overall Summary", total_amount:"Total Payments", contracts_total:"Total Contracts",
    type:"Type", contract_no:"Contract No.", name:"Name", created_at:"Created At", ends_at:"Ends At", actions:"Actions", view:"View", edit:"Edit",
    add_contract:"Add Contract", back_dashboard:"Back to Dashboard", back_list:"Back to List",
    add_temp:"Add Temporary Contract", edit_temp:"Edit Temporary Contract",
    first_party:"First Party", employee_name:"Employee Name", job_title:"Job Title", client_name:"Client Name", third_party:"Third Party", date_to:"End Date", contract_lang:"Contract Language",
    special_terms:"Special Terms", can_edit:"Editable", signatures:"Signatures", sign_first_party:"Sona Recruitment Signature", sign_second_party:"Client Signature", sign_employee:"Employee Signature", clear:"Clear", save_sign:"Save Signature", save:"Save",
    contract_type:"Contract", phone:"Phone", payments:"Payments", payments_today:"Today's Payments", payment_method:"Method", amount:"Amount", note:"Note", add:"Add", desc:"Description", date:"Date",
    reports:"Reports", search_contracts:"Search Contracts", search:"Search", search_placeholder:"Contract No / Phone / Name", totals_aed:"Totals (AED)", currency:"AED", count:"Count",
    users:"Users", username:"Username", password:"Password", role:"Role", add_user:"Add User",
    settings:"Settings", brand_name:"Brand Name", tax_enabled:"Enable VAT 5%", vat_percent:"VAT %", show_tax_number:"Show Tax Number", tax_number:"Tax Number", yes:"Yes", no:"No"
  }
};
function t(lang,key){ return (I18N[lang]&&I18N[lang][key])||key; }

app.set('view engine','ejs');
app.set('views',path.join(__dirname,'views'));
app.use(express.static(path.join(__dirname,'public')));
app.use('/uploads', express.static(path.join(__dirname,'uploads')));
app.use(bodyParser.urlencoded({extended:true}));
app.use(session({
  store:new SQLiteStore({db:'sessions.sqlite', dir: DATA_DIR}),
  secret:process.env.SESSION_SECRET||'sona-secret',
  resave:false, saveUninitialized:false
}));

function requireAuth(req,res,next){ if(!req.session.user) return res.redirect('/login'); next(); }
function getLang(req){ return req.session.lang||'ar'; }
app.use((req,res,next)=>{ res.locals.lang=getLang(req); res.locals.user=req.session.user; res.locals.t=(k)=>t(getLang(req),k); next(); });

app.get('/lang/toggle',(req,res)=>{ req.session.lang = (getLang(req)==='en'?'ar':'en'); res.redirect('back'); });

// Login
app.get('/login',(req,res)=> res.render('login',{error:null}));
app.post('/login', async (req,res)=>{
  const {username,password}=req.body;
  const u = await get("SELECT * FROM users WHERE username=?", [username]);
  if(!u) return res.render('login',{error:'بيانات الدخول غير صحيحة'});
  const ok = await bcrypt.compare(password,u.password_hash);
  if(!ok) return res.render('login',{error:'بيانات الدخول غير صحيحة'});
  req.session.user={id:u.id,username:u.username,role:u.role};
  res.redirect('/');
});
app.get('/logout',(req,res)=> req.session.destroy(()=>res.redirect('/login')));

// Dashboard
app.get('/', requireAuth, async (req,res)=>{
  const today = await get(`
    SELECT 
      (SELECT COUNT(*) FROM contracts_all WHERE date(created_at)=date('now')) AS contracts_count,
      (SELECT COUNT(*) FROM payments WHERE date(date)=date('now')) AS payments_count,
      IFNULL((SELECT SUM(amount) FROM payments WHERE date(date)=date('now')),0) AS total_amount
  `);
  const summary = await get(`
    SELECT 
      (SELECT COUNT(*) FROM contracts_all) AS contracts_total,
      IFNULL((SELECT SUM(amount) FROM payments),0) AS total_amount,
      CASE WHEN (SELECT COUNT(*) FROM contracts_all)=0 THEN 0
           ELSE (SELECT IFNULL(SUM(amount),0) FROM payments) * 1.0 / (SELECT COUNT(*) FROM contracts_all) END AS avg_per_contract
  `);
  const nearing = await all(`
    SELECT id, contract_no, name, date_to, kind, UPPER(kind) AS type
    FROM contracts_all
    WHERE date_to IS NOT NULL AND date(date_to) <= date('now','+7 day')
    ORDER BY date(date_to) ASC LIMIT 20
  `);
  const last5 = await all(`
    SELECT id, contract_no, name, created_at, kind, UPPER(kind) AS type
    FROM contracts_all ORDER BY id DESC LIMIT 5
  `);
  res.render('dashboard',{today,summary,nearing,last5, title:t(getLang(req),'dashboard')});
});

// Contracts list
app.get('/contracts/temp', requireAuth, async (req,res)=>{
  const rows = await all("SELECT id,contract_no,(employee_name||' / '||client_name) AS name,date_to FROM contracts_temp ORDER BY id DESC");
  res.render('contracts_list',{title:t(getLang(req),'nav_temp'),kind:'temp', rows});
});
app.get('/contracts/perm', requireAuth, async (req,res)=>{
  const rows = await all("SELECT id,contract_no,(sponsor_name||' / '||employee_name) AS name,date_to FROM contracts_perm ORDER BY id DESC");
  res.render('contracts_list',{title:t(getLang(req),'nav_perm'),kind:'perm', rows});
});
app.get('/contracts/trial', requireAuth, async (req,res)=>{
  const rows = await all("SELECT id,contract_no,(sponsor_name||' / '||worker_name) AS name,date_to FROM contracts_trial ORDER BY id DESC");
  res.render('contracts_list',{title:t(getLang(req),'nav_trial'),kind:'trial', rows});
});

// Add/Edit TEMP
app.get('/contracts/temp/new', requireAuth, async (req,res)=>{
  const nextNo = 'TMP-' + Math.floor(100000 + Math.random()*899999);
  res.render('contracts_temp_form',{mode:'new',postUrl:'/contracts/temp/new',item:{lang:getLang(req)},autoNo:nextNo,defaultTerms:defaultTerms(getLang(req))});
});
function defaultTerms(lang){
  if(lang==='en'){
    return [
      "1- The Second Party may not assign the worker sponsored by Sona Recruitment to work at any place other than agreed in this contract.",
      "2- If the worker dies during the contract period, the Second Party (Client) is responsible for the costs of repatriating the worker’s body to their home country or as per applicable laws within the state.",
      "3- This contract becomes void if Sona Recruitment’s worker refuses to work for the Second Party (Client). The Second Party shall be entitled to a replacement within one month or a refund for the remaining period.",
      "4- The worker is entitled to one day off per week and a maximum of 8 working hours per day."
    ].join("\\n");
  }
  return [
    "1- لايحق للطرف الثاني أن يجعل العامل الذي يكون على إقامة سونا للتوظيف بالعمل في مكان آخر غير المتفق عليه في هذا العقد.",
    "2- إذا توفي العامل في فترة سريان العقد يكون الطرف الثاني (العميل) مسؤولًا عن تكاليف نقل جثمان العامل إلى موطنه أو حسب القوانين المتبعة داخل الدولة.",
    "3- يعتبر هذا العقد لاغيًا إذا رفض عامل سونا للتوظيف العمل لدى الطرف الثاني (العميل)، ويحق للطرف الثاني المطالبة بالبديل في مدة أقصاها شهر أو إرجاع المبلغ عن المدة المتبقية.",
    "4- يحق للعامل راحة لمدة يوم في الأسبوع بالإضافة إلى عدد 8 ساعات عمل في اليوم."
  ].join("\\n");
}
app.post('/contracts/temp/new', requireAuth, async (req,res)=>{
  const {contract_no,employee_name,job_title,client_name,third_party_name,date_to,terms,lang,sig_first_party,sig_second_party,sig_employee}=req.body;
  await run(`INSERT INTO contracts_temp(contract_no,employee_name,job_title,client_name,third_party_name,date_to,terms,lang,sig_first_party,sig_second_party,sig_employee) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    [contract_no,employee_name,job_title,client_name,third_party_name||null,date_to||null,terms||defaultTerms('ar'),lang||'ar',sig_first_party||null,sig_second_party||null,sig_employee||null]);
  await run(`INSERT INTO contracts_all(kind,contract_no,name,date_to,created_at) VALUES(?,?,?,?,datetime('now'))`,
    ['temp',contract_no, `${employee_name} / ${client_name}`, date_to||null]);
  res.redirect('/contracts/temp');
});

// View + PDF
function dataURLtoBuffer(dataURL){
  try{
    const base64 = dataURL.split(',')[1];
    return Buffer.from(base64,'base64');
  }catch(e){ return null; }
}
app.get('/contracts/:kind/:id', requireAuth, async (req,res)=>{
  const {kind,id}=req.params;
  let item=null,typeLabel='';
  if(kind==='temp'){ item = await get("SELECT id,contract_no,(employee_name||' / '||client_name) AS name, job_title, NULL as phone, date_to, created_at, terms FROM contracts_temp WHERE id=?", [id]); typeLabel = (getLang(req)==='en'?'Temporary':'مؤقت'); }
  if(kind==='perm'){ item = await get("SELECT id,contract_no,(sponsor_name||' / '||employee_name) AS name, NULL as job_title, sponsor_phone as phone, date_to, created_at, terms FROM contracts_perm WHERE id=?", [id]); typeLabel=(getLang(req)==='en'?'Permanent':'دائم'); }
  if(kind==='trial'){ item = await get("SELECT id,contract_no,(sponsor_name||' / '||worker_name) AS name, NULL as job_title, NULL as phone, date_to, created_at, terms FROM contracts_trial WHERE id=?", [id]); typeLabel=(getLang(req)==='en'?'Trial':'تجربة'); }
  if(!item) return res.redirect('/');
  res.render('contract_view',{item,kind,typeLabel});
});
app.get('/contracts/:kind/:id/pdf', requireAuth, async (req,res)=>{
  const {kind,id}=req.params;
  let row=null,label='';
  if(kind==='temp'){ row = await get("SELECT * FROM contracts_temp WHERE id=?", [id]); label=(row.lang==='en'?'Temporary':'مؤقت'); }
  if(kind==='perm'){ row = await get("SELECT * FROM contracts_perm WHERE id=?", [id]); label=(row.lang==='en'?'Permanent':'دائم'); }
  if(kind==='trial'){ row = await get("SELECT * FROM contracts_trial WHERE id=?", [id]); label=(row.lang==='en'?'Trial':'تجربة'); }
  if(!row) return res.redirect('/');

  // settings
  const s = await get("SELECT key,value FROM settings WHERE key IN ('brand_name','vat_enabled','vat_percent','show_tax_number','tax_number')");

  const doc = new PDFDocument({margin:40}); const filename=`contract-${kind}-${row.contract_no}.pdf`;
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`inline; filename=${filename}`);
  const logoPath = path.join(__dirname,'public','logo.png');
  if(fs.existsSync(logoPath)){ const w=100; const x=(doc.page.width/2)-w/2; doc.image(logoPath, x, 20, {width:w}); }
  doc.moveDown(3);
  doc.fontSize(16).text((getLang(req)==='en'?'Contract':'عقد')+` (${label}) - #${row.contract_no}`, {align:'center'});
  doc.moveDown();
  doc.fontSize(12).text(`${(row.lang==='en'?'First Party':'الطرف الأول')}: ${'سونا للتوظيف – العين'}`, {align:'right'});
  if(kind==='temp'){
    doc.text(`${row.lang==='en'?'Employee':'اسم العامل'}: ${row.employee_name}`, {align:'right'});
    doc.text(`${row.lang==='en'?'Job Title':'المهنة'}: ${row.job_title}`, {align:'right'});
    doc.text(`${row.lang==='en'?'Client (Second Party)':'العميل (الطرف الثاني)'}: ${row.client_name}`, {align:'right'});
    if(row.third_party_name) doc.text(`${row.lang==='en'?'Third Party':'الطرف الثالث'}: ${row.third_party_name}`, {align:'right'});
  }
  if(row.date_to) doc.text(`${row.lang==='en'?'Ends At':'ينتهي في'}: ${row.date_to}`, {align:'right'});
  doc.moveDown().text(row.lang==='en'?'Special Terms:':'الشروط الخاصة:',{align:'right'}).moveDown(0.5);
  doc.fontSize(11).text(row.terms||"", {align:'right'});

  // signatures (temp)
  if(kind==='temp'){
    doc.moveDown();
    const y=doc.y;
    doc.text(row.lang==='en'?'First Party Signature':'توقيع الطرف الأول', {align:'right'});
    if(row.sig_first_party){ const b=dataURLtoBuffer(row.sig_first_party); if(b) doc.image(b, doc.page.width-200, y, {width:120}); }
    doc.moveDown();
    const y2=doc.y; doc.text(row.lang==='en'?'Second Party Signature':'توقيع الطرف الثاني (العميل)', {align:'right'});
    if(row.sig_second_party){ const b=dataURLtoBuffer(row.sig_second_party); if(b) doc.image(b, doc.page.width-200, y2, {width:120}); }
    doc.moveDown();
    const y3=doc.y; doc.text(row.lang==='en'?'Employee Signature':'توقيع الموظف', {align:'right'});
    if(row.sig_employee){ const b=dataURLtoBuffer(row.sig_employee); if(b) doc.image(b, doc.page.width-200, y3, {width:120}); }
  }
  doc.end(); doc.pipe(res);
});

// Reports + Payments
app.get('/reports', requireAuth, async (req,res)=>{
  const q=(req.query.q||'').trim();
  let results=[], total=0;
  if(q){
    results = await all(`
      SELECT 'TMP' AS type, 'temp' AS kind, id, contract_no, (employee_name||' / '||client_name) AS name, NULL as phone FROM contracts_temp WHERE contract_no LIKE ? OR employee_name LIKE ? OR client_name LIKE ?
      UNION ALL
      SELECT 'PRM','perm', id, contract_no, (sponsor_name||' / '||employee_name) AS name, sponsor_phone FROM contracts_perm WHERE contract_no LIKE ? OR sponsor_name LIKE ? OR employee_name LIKE ? OR sponsor_phone LIKE ?
      UNION ALL
      SELECT 'TRL','trial', id, contract_no, (sponsor_name||' / '||worker_name) AS name, NULL FROM contracts_trial WHERE contract_no LIKE ? OR sponsor_name LIKE ? OR worker_name LIKE ?
    `,[`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`,`%${q}%`]);
    total = (await get("SELECT IFNULL(SUM(amount),0) AS t FROM payments"))?.t || 0;
  }
  res.render('reports',{q,results,total, title:t(getLang(req),'reports')});
});

app.get('/payments', requireAuth, async (req,res)=>{
  const rows = await all("SELECT * FROM payments WHERE date(date)=date('now') ORDER BY id DESC");
  res.render('payments',{rows, title:t(getLang(req),'payments')});
});
app.post('/payments/new', requireAuth, async (req,res)=>{
  const {contract_no,method,amount,note}=req.body;
  await run("INSERT INTO payments(contract_no,method,amount,note,date) VALUES(?,?,?,?,date('now'))",[contract_no||null,method||'cash',parseFloat(amount||0)||0,note||'']);
  res.redirect('/payments');
});

// Users
app.get('/users', requireAuth, async (req,res)=>{
  const rows = await all("SELECT id,username,role FROM users ORDER BY id");
  res.render('users',{rows, title:t(getLang(req),'users')});
});
app.post('/users/new', requireAuth, async (req,res)=>{
  const {username,password,role}=req.body;
  const h = await bcrypt.hash(password,10);
  try{
    await run("INSERT INTO users(username,password_hash,role) VALUES(?,?,?)",[username,h,role||'staff']);
  }catch(e){}
  res.redirect('/users');
});

// Settings
app.get('/settings', requireAuth, async (req,res)=>{
  const rows = await all("SELECT key,value FROM settings");
  const s = {}; rows.forEach(r=>s[r.key]=r.value);
  res.render('settings',{s, title:t(getLang(req),'settings')});
});
app.post('/settings', requireAuth, async (req,res)=>{
  const keys=['brand_name','vat_enabled','vat_percent','show_tax_number','tax_number'];
  for(const k of keys){
    const v = req.body[k] || '';
    await run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[k, String(v)]);
  }
  res.redirect('/settings');
});

// --- start server and bootstrap DB
app.listen(PORT, async ()=>{
  await dbInit();
  // ensure settings defaults
  const defaults = {
    brand_name:'سونا للتوظيف – العين', vat_enabled:'1', vat_percent:'5', show_tax_number:'0', tax_number:''
  };
  for(const [k,v] of Object.entries(defaults)){
    await run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING",[k,v]);
  }
  // ensure admin user sona/sona
  const u = await get("SELECT id FROM users WHERE username='sona'");
  if(!u){
    const h= await bcrypt.hash('sona',10);
    await run("INSERT INTO users(username,password_hash,role) VALUES(?,?,?)",['sona',h,'admin']);
  }
  console.log('Sona v5 expanded running http://localhost:'+PORT);
});
