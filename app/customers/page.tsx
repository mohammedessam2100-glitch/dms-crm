"use client";

import { useEffect, useState, FormEvent } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";

type Customer = {
  id: string;
  full_name: string;
  phone: string;
  requested_service: string | null;
  status: string;
  created_at: string;
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function loadCustomers() {
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("customers")
        .select("id,full_name,phone,requested_service,status,created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل العملاء");
    }
  }

  useEffect(() => {
    void loadCustomers();
  }, []);

  async function addCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!name.trim() || !phone.trim()) {
      setMessage("اكتب اسم العميل ورقم الهاتف.");
      return;
    }

    setLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!authData.user) throw new Error("سجل الدخول أولاً.");

      const { error } = await supabase.from("customers").insert({
        full_name: name.trim(),
        phone: phone.trim(),
        requested_service: service.trim() || null,
        assigned_to: authData.user.id,
        created_by: authData.user.id,
        status: "new_lead"
      });

      if (error) throw error;

      setName("");
      setPhone("");
      setService("");
      setMessage("تمت إضافة العميل بنجاح.");
      await loadCustomers();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء الحفظ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" style={{ maxWidth: 900, margin: "35px auto", padding: 20 }}>
      <h1>إدارة العملاء</h1>
      <p>إضافة عميل جديد وعرض العملاء المسجلين.</p>

      <form onSubmit={addCustomer} style={{ display: "grid", gap: 12, padding: 20, border: "1px solid #ddd", borderRadius: 12 }}>
        <label>
          اسم العميل *
          <input required value={name} onChange={e => setName(e.target.value)} placeholder="اسم العميل" style={{ display: "block", width: "100%", padding: 12, marginTop: 6 }} />
        </label>

        <label>
          رقم الهاتف *
          <input required value={phone} onChange={e => setPhone(e.target.value)} placeholder="رقم الهاتف" style={{ display: "block", width: "100%", padding: 12, marginTop: 6 }} />
        </label>

        <label>
          الخدمة المطلوبة
          <input value={service} onChange={e => setService(e.target.value)} placeholder="الخدمة المطلوبة" style={{ display: "block", width: "100%", padding: 12, marginTop: 6 }} />
        </label>

        <button disabled={loading} type="submit" style={{ padding: 14, cursor: "pointer" }}>
          {loading ? "جارٍ الحفظ..." : "إضافة العميل"}
        </button>

        {message && <p role="status">{message}</p>}
      </form>

      <h2 style={{ marginTop: 30 }}>العملاء المسجلون</h2>

      {customers.length === 0 ? (
        <p>لا توجد بيانات عملاء ظاهرة حتى الآن.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "right", padding: 10 }}>الاسم</th>
                <th style={{ textAlign: "right", padding: 10 }}>الهاتف</th>
                <th style={{ textAlign: "right", padding: 10 }}>الخدمة</th>
                <th style={{ textAlign: "right", padding: 10 }}>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {customers.map(customer => (
                <tr key={customer.id}>
                  <td style={{ padding: 10 }}>{customer.full_name}</td>
                  <td style={{ padding: 10 }}>{customer.phone}</td>
                  <td style={{ padding: 10 }}>{customer.requested_service || "—"}</td>
                  <td style={{ padding: 10 }}>{customer.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
