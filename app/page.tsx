import {
  Activity, CalendarDays, CheckCircle2, Clock3, LayoutDashboard,
  Users, UserPlus, Bell, BarChart3, Settings, Building2, ArrowUpLeft
} from "lucide-react";

const stats = [
  { label: "إجمالي العملاء", value: "—", note: "سيظهر بعد ربط قاعدة البيانات", icon: Users },
  { label: "عملاء جدد", value: "—", note: "خلال الفترة المحددة", icon: UserPlus },
  { label: "حجوزات مؤكدة", value: "—", note: "جميع الفروع", icon: CalendarDays },
  { label: "متابعات متأخرة", value: "—", note: "تحتاج إلى إجراء", icon: Clock3 }
];

const nav = [
  ["لوحة التحكم", LayoutDashboard],
  ["العملاء", Users],
  ["إضافة عميل", UserPlus],
  ["المتابعات", Activity],
  ["الحجوزات", CalendarDays],
  ["الإشعارات", Bell],
  ["التقارير", BarChart3],
  ["الفروع", Building2],
  ["الإعدادات", Settings]
] as const;

export default function Home() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">D</div>
          <div><strong>DMS CRM</strong><span>إدارة العملاء والحجوزات</span></div>
        </div>
        <div className="nav-label">القائمة الرئيسية</div>
        <nav>
          {nav.map(([label, Icon], i) => (
            <a className={`nav-item ${i === 0 ? "active" : ""}`} href="#" key={label}>
              <Icon size={18} /><span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">DM</div>
          <div><strong>مساحة العمل</strong><span>بانتظار إعداد حساب المدير</span></div>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <div className="eyebrow">DMS CLINIC / CRM</div>
            <h1>لوحة التحكم</h1>
            <p>نظرة عامة على العملاء والمتابعات والحجوزات.</p>
          </div>
          <div className="top-actions">
            <button className="icon-button" aria-label="الإشعارات"><Bell size={19}/></button>
            <div className="profile"><div className="avatar">DM</div><span>مدير النظام</span></div>
          </div>
        </header>

        <div className="welcome">
          <div>
            <span className="welcome-tag">مرحباً بك في DMS CRM</span>
            <h2>كل متابعة تقرّبك من حجز جديد.</h2>
            <p>ابدأ بإعداد قاعدة البيانات وحسابات الفريق لتفعيل مؤشرات الأداء.</p>
          </div>
          <div className="welcome-icon"><Activity size={34}/></div>
        </div>

        <div className="section-heading">
          <div><h2>ملخص الأداء</h2><span>ستُعرض الأرقام الفعلية بعد توصيل Supabase</span></div>
          <button className="date-filter">كل الفترات <ArrowUpLeft size={15}/></button>
        </div>

        <div className="stats-grid">
          {stats.map(({ label, value, note, icon: Icon }) => (
            <article className="stat-card" key={label}>
              <div className="stat-top"><span>{label}</span><div className="stat-icon"><Icon size={19}/></div></div>
              <strong className="stat-value">{value}</strong>
              <span className="stat-note">{note}</span>
            </article>
          ))}
        </div>

        <div className="lower-grid">
          <article className="panel">
            <div className="panel-heading"><div><h3>آخر المتابعات</h3><p>سجل آخر تفاعلات فريق خدمة العملاء</p></div><span className="soft-pill">قريباً</span></div>
            <div className="empty-state"><div className="empty-icon"><Activity size={22}/></div><strong>لا توجد بيانات بعد</strong><span>ستظهر المتابعات هنا بعد إنشاء قاعدة البيانات وإضافة العملاء.</span></div>
          </article>
          <article className="panel">
            <div className="panel-heading"><div><h3>الحجوزات القادمة</h3><p>مواعيد الفروع</p></div><span className="soft-pill">قريباً</span></div>
            <div className="empty-state"><div className="empty-icon"><CalendarDays size={22}/></div><strong>لا توجد حجوزات بعد</strong><span>ستظهر الحجوزات بعد تفعيل إدارة المواعيد.</span></div>
          </article>
        </div>
        <footer>© DMS Clinic · DMS CRM <span>نسخة تأسيسية — لا تستخدم لبيانات العملاء الفعلية قبل استكمال الأمان والاختبار.</span></footer>
      </section>
    </main>
  );
}
