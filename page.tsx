'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, Bell, CalendarDays, CheckCircle2, Clock3,
  LayoutDashboard, LogOut, Plus, Search, Settings, Users, UserPlus,
  Building2, BarChart3, RefreshCw, X
} from 'lucide-react';
import { getSupabaseBrowserClient } from '../lib/supabase/client';

type Profile = { id: string; full_name: string | null; role: 'admin' | 'employee'; is_active: boolean };
type Branch = { id: string; name: string; is_active: boolean };
type Customer = {
  id: string; full_name: string; phone: string; requested_service: string | null;
  source: string | null; campaign_name: string | null; status: string;
  next_follow_up_at: string | null; booking_date: string | null;
  booking_branch_id: string | null; notes: string | null; assigned_to: string | null;
  created_at: string;
};
type Employee = { id: string; full_name: string | null; role: string; is_active: boolean };

const statusLabels: Record<string, string> = {
  new_lead: 'عميل جديد', no_answer: 'لا يرد', busy: 'مشغول / مغلق',
  follow_up_later: 'متابعة لاحقًا', interested: 'مهتم',
  booking_confirmed: 'حجز مؤكد', attended: 'حضر', no_show: 'لم يحضر',
  not_interested: 'غير مهتم', follow_up_closed: 'متابعة مغلقة'
};
const statusOptions = Object.entries(statusLabels);
const branchNames: Record<string, string> = { October: 'أكتوبر', Alexandria: 'الإسكندرية', Dokki: 'الدقي' };

export default function Home() {
  const [supabase] = useState(() => getSupabaseBrowserClient());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tab, setTab] = useState<'dashboard' | 'customers' | 'add'>('dashboard');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    full_name: '', phone: '', requested_service: '', source: '', campaign_name: '',
    assigned_to: '', booking_branch_id: '', notes: ''
  });

  const loadData = useCallback(async (uid: string, currentProfile: Profile) => {
    setBusy(true);
    setError('');
    const [customerResult, branchResult, employeeResult] = await Promise.all([
      supabase.from('customers').select('id,full_name,phone,requested_service,source,campaign_name,status,next_follow_up_at,booking_date,booking_branch_id,notes,assigned_to,created_at').order('created_at', { ascending: false }).limit(300),
      supabase.from('branches').select('id,name,is_active').eq('is_active', true).order('name'),
      currentProfile.role === 'admin'
        ? supabase.from('profiles').select('id,full_name,role,is_active').eq('is_active', true).order('full_name')
        : Promise.resolve({ data: [{ id: uid, full_name: currentProfile.full_name, role: currentProfile.role, is_active: true }], error: null })
    ]);
    if (customerResult.error) setError(`تعذر تحميل العملاء: ${customerResult.error.message}`);
    else setCustomers((customerResult.data || []) as Customer[]);
    if (branchResult.error) setError(`تعذر تحميل الفروع: ${branchResult.error.message}`);
    else setBranches((branchResult.data || []) as Branch[]);
    if (employeeResult.error) setError(`تعذر تحميل الموظفين: ${employeeResult.error.message}`);
    else setEmployees((employeeResult.data || []) as Employee[]);
    setBusy(false);
  }, [supabase]);

  const loadSession = useCallback(async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) { setUserId(''); setProfile(null); setLoading(false); return; }
    setUserId(session.user.id);
    const { data, error: profileError } = await supabase.from('profiles')
      .select('id,full_name,role,is_active').eq('id', session.user.id).maybeSingle();
    if (profileError || !data) {
      setError(profileError?.message || 'حسابك موجود لكن ملف الصلاحيات غير موجود. تواصل مع مدير النظام.');
      setLoading(false); return;
    }
    if (!data.is_active) {
      await supabase.auth.signOut(); setError('هذا الحساب غير نشط. تواصل مع مدير النظام.');
      setLoading(false); return;
    }
    setProfile(data as Profile);
    await loadData(session.user.id, data as Profile);
    setLoading(false);
  }, [supabase, loadData]);

  useEffect(() => {
    void loadSession();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setUserId(''); setProfile(null); setCustomers([]); }
    });
    return () => listener.subscription.unsubscribe();
  }, [supabase, loadSession]);

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return [
      { label: 'إجمالي العملاء', value: customers.length, note: 'العملاء المتاحون لحسابك', icon: Users },
      { label: 'عملاء جدد', value: customers.filter(c => c.status === 'new_lead').length, note: 'بحالة عميل جديد', icon: UserPlus },
      { label: 'حجوزات مؤكدة', value: customers.filter(c => c.status === 'booking_confirmed').length, note: 'بحالة حجز مؤكد', icon: CalendarDays },
      { label: 'متابعات متأخرة', value: customers.filter(c => c.next_follow_up_at && c.next_follow_up_at.slice(0, 10) < today && !['attended','no_show','not_interested','follow_up_closed'].includes(c.status)).length, note: 'تحتاج إلى إجراء', icon: Clock3 }
    ];
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter(c => [c.full_name, c.phone, c.requested_service || '', c.campaign_name || ''].some(v => v.toLowerCase().includes(term)));
  }, [customers, search]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (loginError) { setError('تعذر تسجيل الدخول. راجع البريد الإلكتروني وكلمة المرور.'); setBusy(false); return; }
    await loadSession(); setBusy(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut(); setProfile(null); setUserId(''); setCustomers([]); setNotice('تم تسجيل الخروج.');
  }

  async function handleAddCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    if (!profile || !userId) return;
    const normalizedPhone = form.phone.replace(/[^0-9+]/g, '');
    if (normalizedPhone.length < 8) { setError('اكتب رقم هاتف صحيحًا.'); return; }
    const assignedTo = profile.role === 'admin' ? (form.assigned_to || userId) : userId;
    setBusy(true);
    const { data: duplicate, error: duplicateError } = await supabase.from('customers')
      .select('id,full_name,phone').eq('phone_normalized', normalizedPhone).maybeSingle();
    if (duplicateError) { setError(`تعذر التحقق من تكرار الرقم: ${duplicateError.message}`); setBusy(false); return; }
    if (duplicate) { setError(`رقم الهاتف مسجل بالفعل للعميل: ${duplicate.full_name} (${duplicate.phone}).`); setBusy(false); return; }
    const { data: created, error: insertError } = await supabase.from('customers').insert({
      full_name: form.full_name.trim(), phone: form.phone.trim(), requested_service: form.requested_service.trim() || null,
      source: form.source.trim() || null, campaign_name: form.campaign_name.trim() || null,
      assigned_to: assignedTo, created_by: userId, status: 'new_lead',
      booking_branch_id: form.booking_branch_id || null, notes: form.notes.trim() || null
    }).select('id').single();
    if (insertError) {
      setError(insertError.code === '23505' ? 'رقم الهاتف مسجل بالفعل.' : `تعذر حفظ العميل: ${insertError.message}`);
      setBusy(false); return;
    }
    if (created?.id) {
      await supabase.from('activities').insert({ customer_id: created.id, actor_id: userId, activity_type: 'created', details: 'تم إنشاء سجل العميل.' });
    }
    setForm({ full_name: '', phone: '', requested_service: '', source: '', campaign_name: '', assigned_to: '', booking_branch_id: '', notes: '' });
    setNotice('تم حفظ العميل بنجاح.');
    await loadData(userId, profile); setTab('customers'); setBusy(false);
  }

  async function updateStatus(customer: Customer, nextStatus: string) {
    if (!profile) return;
    setError('');
    const { error: updateError } = await supabase.from('customers').update({ status: nextStatus }).eq('id', customer.id);
    if (updateError) { setError(`تعذر تحديث الحالة: ${updateError.message}`); return; }
    await supabase.from('activities').insert({ customer_id: customer.id, actor_id: userId, activity_type: 'status_change', details: `تغيير الحالة من ${statusLabels[customer.status] || customer.status} إلى ${statusLabels[nextStatus] || nextStatus}.` });
    await loadData(userId, profile);
  }

  if (loading) return <div className="loading-screen"><div className="loader"/>جاري تحميل نظام DMS CRM...</div>;

  if (!profile) return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand"><div className="brand-mark">D</div><div><strong>DMS CRM</strong><span>DMS Clinic · إدارة العملاء والحجوزات</span></div></div>
        <h1>تسجيل الدخول</h1><p className="login-subtitle">سجّل الدخول بحساب المدير أو حساب الموظف.</p>
        {error && <div className="alert error"><AlertCircle size={17}/>{error}</div>}
        <form onSubmit={handleLogin} className="stack-form">
          <label>البريد الإلكتروني<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required placeholder="name@example.com"/></label>
          <label>كلمة المرور<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required placeholder="كلمة المرور"/></label>
          <button className="primary-button full" type="submit" disabled={busy}>{busy ? 'جاري الدخول...' : 'دخول إلى النظام'}</button>
        </form>
        <div className="login-foot">الدخول متاح للحسابات التي أنشأها مدير النظام فقط.</div>
      </section>
    </main>
  );

  const displayName = profile.full_name?.trim() || (profile.role === 'admin' ? 'مدير النظام' : 'موظف خدمة العملاء');
  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
    { id: 'customers', label: 'العملاء', icon: Users },
    { id: 'add', label: 'إضافة عميل', icon: UserPlus }
  ] as const;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">D</div><div><strong>DMS CRM</strong><span>إدارة العملاء والحجوزات</span></div></div>
        <div className="nav-label">القائمة الرئيسية</div>
        <nav>{navItems.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? 'active' : ''}`} onClick={() => { setTab(item.id); setError(''); setNotice(''); }}><item.icon size={18}/><span>{item.label}</span></button>)}</nav>
        <div className="sidebar-footer"><div className="avatar">{profile.role === 'admin' ? 'DM' : 'EMP'}</div><div><strong>{displayName}</strong><span>{profile.role === 'admin' ? 'مدير النظام' : 'موظف خدمة العملاء'}</span></div></div>
      </aside>
      <section className="content">
        <header className="topbar">
          <div><div className="eyebrow">DMS CLINIC / CRM</div><h1>{tab === 'dashboard' ? 'لوحة التحكم' : tab === 'customers' ? 'العملاء' : 'إضافة عميل جديد'}</h1><p>إدارة العملاء والمتابعات والحجوزات في مكان واحد.</p></div>
          <div className="top-actions"><button className="icon-button" onClick={() => void loadData(userId, profile)} aria-label="تحديث البيانات"><RefreshCw size={18}/></button><div className="profile"><div className="avatar">{profile.role === 'admin' ? 'DM' : 'EMP'}</div><span>{displayName}</span></div><button className="icon-button" onClick={handleLogout} aria-label="تسجيل الخروج"><LogOut size={18}/></button></div>
        </header>
        {error && <div className="alert error"><AlertCircle size={17}/>{error}<button onClick={() => setError('')} aria-label="إغلاق"><X size={15}/></button></div>}
        {notice && <div className="alert success"><CheckCircle2 size={17}/>{notice}<button onClick={() => setNotice('')} aria-label="إغلاق"><X size={15}/></button></div>}

        {tab === 'dashboard' && <>
          <div className="welcome"><div><span className="welcome-tag">مرحباً بك في DMS CRM</span><h2>كل متابعة تقرّبك من حجز جديد.</h2><p>تم تسجيل الدخول بنجاح. البيانات المعروضة تخص صلاحيات حسابك.</p></div><div className="welcome-icon"><Activity size={34}/></div></div>
          <div className="section-heading"><div><h2>ملخص الأداء</h2><span>الأرقام من قاعدة البيانات</span></div><button className="date-filter" onClick={() => void loadData(userId, profile)}><RefreshCw size={15}/> تحديث</button></div>
          <div className="stats-grid">{stats.map(({ label, value, note, icon: Icon }) => <article className="stat-card" key={label}><div className="stat-top"><span>{label}</span><div className="stat-icon"><Icon size={19}/></div></div><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></article>)}</div>
          <div className="lower-grid"><article className="panel"><div className="panel-heading"><div><h3>آخر العملاء المضافين</h3><p>أحدث السجلات التي يمكنك الوصول إليها</p></div><button className="text-button" onClick={() => setTab('customers')}>عرض الكل</button></div><CustomerRows customers={customers.slice(0, 5)} branches={branches} onStatus={updateStatus}/></article><article className="panel"><div className="panel-heading"><div><h3>الفروع المتاحة</h3><p>الفروع المعرفة في قاعدة البيانات</p></div><Building2 size={18}/></div><div className="branch-list">{branches.map(branch => <div className="branch-row" key={branch.id}><span className="branch-dot"/><strong>{branchNames[branch.name] || branch.name}</strong></div>)}{branches.length === 0 && <div className="empty-small">لا توجد فروع مفعّلة.</div>}</div></article></div>
        </>}

        {tab === 'customers' && <article className="panel customer-panel"><div className="panel-heading customer-heading"><div><h3>قاعدة العملاء</h3><p>{customers.length} عميل ظاهر حسب صلاحيات الحساب</p></div><button className="primary-button" onClick={() => setTab('add')}><Plus size={16}/> إضافة عميل</button></div><div className="search-wrap"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث بالاسم أو رقم الهاتف أو الخدمة..."/></div><CustomerRows customers={filteredCustomers} branches={branches} onStatus={updateStatus} showAll/></article>}

        {tab === 'add' && <article className="panel form-panel"><div className="panel-heading"><div><h3>بيانات العميل</h3><p>أدخل البيانات الأساسية يدويًا. لا يتم الاتصال بواتساب أو استيراد محادثات.</p></div></div><form className="customer-form" onSubmit={handleAddCustomer}>
          <label>اسم العميل *<input value={form.full_name} onChange={e => setForm({...form, full_name:e.target.value})} required maxLength={120} placeholder="الاسم بالكامل"/></label>
          <label>رقم الهاتف *<input type="tel" value={form.phone} onChange={e => setForm({...form, phone:e.target.value})} required maxLength={30} placeholder="01xxxxxxxxx"/></label>
          <label>الخدمة المطلوبة<input value={form.requested_service} onChange={e => setForm({...form, requested_service:e.target.value})} maxLength={120} placeholder="اسم الخدمة"/></label>
          <label>مصدر العميل<input value={form.source} onChange={e => setForm({...form, source:e.target.value})} maxLength={120} placeholder="فيسبوك، إنستجرام، إحالة..."/></label>
          <label>اسم الحملة<input value={form.campaign_name} onChange={e => setForm({...form, campaign_name:e.target.value})} maxLength={120} placeholder="اختياري"/></label>
          {profile.role === 'admin' && <label>الموظف المسؤول<select value={form.assigned_to} onChange={e => setForm({...form, assigned_to:e.target.value})}><option value="">تعييني أنا كمدير</option>{employees.filter(e => e.role === 'employee').map(e => <option key={e.id} value={e.id}>{e.full_name || 'موظف بدون اسم'}</option>)}</select></label>}
          <label>فرع مبدئي (اختياري)<select value={form.booking_branch_id} onChange={e => setForm({...form, booking_branch_id:e.target.value})}><option value="">بدون تحديد</option>{branches.map(b => <option key={b.id} value={b.id}>{branchNames[b.name] || b.name}</option>)}</select></label>
          <label className="wide">ملاحظات<textarea value={form.notes} onChange={e => setForm({...form, notes:e.target.value})} rows={3} maxLength={2000} placeholder="ملاحظات مختصرة عن طلب العميل"/></label>
          <div className="form-actions"><button className="primary-button" type="submit" disabled={busy}><Plus size={16}/>{busy ? 'جاري الحفظ...' : 'حفظ العميل'}</button><button className="secondary-button" type="button" onClick={() => setTab('customers')}>إلغاء</button></div>
        </form></article>}
        <footer>© DMS Clinic · DMS CRM <span>نسخة تشغيل أولية — اختبر الصلاحيات قبل إدخال بيانات العملاء الفعلية.</span></footer>
      </section>
    </main>
  );
}

function CustomerRows({ customers, branches, onStatus, showAll = false }: {
  customers: Customer[]; branches: Branch[]; onStatus: (customer: Customer, status: string) => void; showAll?: boolean;
}) {
  if (!customers.length) return <div className="empty-state"><div className="empty-icon"><Users size={22}/></div><strong>لا توجد بيانات بعد</strong><span>أضف أول عميل ليظهر هنا.</span></div>;
  return <div className="table-wrap"><table><thead><tr><th>العميل</th><th>الهاتف</th><th>الخدمة</th><th>الحالة</th>{showAll && <th>تاريخ الإضافة</th>}</tr></thead><tbody>{customers.map(customer => <tr key={customer.id}><td><strong>{customer.full_name}</strong></td><td dir="ltr">{customer.phone}</td><td>{customer.requested_service || '—'}</td><td><select className="status-select" value={customer.status} onChange={e => onStatus(customer, e.target.value)}>{statusOptions.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></td>{showAll && <td>{new Date(customer.created_at).toLocaleDateString('ar-EG')}</td>}</tr>)}</tbody></table></div>;
}
