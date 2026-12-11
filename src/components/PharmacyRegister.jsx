import { useEffect, useState, useCallback } from "react";
import { Store, ArrowRight, ShieldCheck, Phone, CheckCircle2 } from "lucide-react";
import { registerPharmacy } from "../api/pharmacyRegistry";

export default function PharmacyRegister({ onGoPharmacist, onGoHome, lang = "ar" }) {
  const isEnglish = lang === "en";
  const [form, setForm] = useState({
    name: "",
    ownerName: "",
    license: "",
    governorate: isEnglish ? "Cairo" : "القاهرة",
    city: isEnglish ? "Cairo" : "القاهرة",
    area: isEnglish ? "Nasr City" : "مدينة نصر",
    address: "",
    phone: "",
    whatsapp: "",
    openingMode: "24h",
    openTime: "09:00",
    closeTime: "23:00",
    deliveryAvailable: true,
    deliveryFee: 30,
    deliveryMinutes: 90,
  });
  const [error, setError] = useState("");
  const [successPharmacy, setSuccessPharmacy] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      setError("");
      const res = registerPharmacy(form);
      setSuccessPharmacy(res);
    } catch (err) {
      setError(err.message || (isEnglish ? "Error during registration." : "حدث خطأ أثناء التسجيل."));
    }
  };

  if (successPharmacy) {
    return (
      <div className="pharmacies-page" dir={isEnglish ? "ltr" : "rtl"} style={{ padding: '40px 20px', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
        <div style={{ background: 'var(--surface)', padding: '40px', borderRadius: '16px', border: '1px solid var(--border)' }}>
          <CheckCircle2 size={64} color="#10b981" style={{ margin: '0 auto 20px' }} />
          <h2>{isEnglish ? "Pharmacy registered successfully!" : "تم تسجيل صيدليتك بنجاح!"}</h2>
          <p style={{ margin: '15px 0', color: 'var(--text-secondary)' }}>
            {isEnglish
              ? `Your pharmacy (${successPharmacy.name}) has been successfully added to the DAWAK network and is ready to receive orders.`
              : `تمت إضافة صيدليتك (${successPharmacy.name}) إلى شبكة صيدليات دواك بنجاح وأصبحت جاهزة لاستقبال الطلبات.`}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '25px' }}>
            <button
              onClick={onGoPharmacist}
              style={{ background: 'var(--accent)', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
            >
              {isEnglish ? "Go to Pharmacist Dashboard 🩺" : "الانتقال لوحة تحكم الصيدلي 🩺"}
            </button>
            <button
              onClick={onGoHome}
              style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-primary)', padding: '12px 24px', borderRadius: '8px', cursor: 'pointer' }}
            >
              {isEnglish ? "Home" : "الرئيسية"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pharmacies-page" dir={isEnglish ? "ltr" : "rtl"} style={{ padding: '40px 20px', maxWidth: '700px', margin: '0 auto' }}>
      <button onClick={onGoHome} style={{ background: 'none', border: 'none', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', cursor: 'pointer', marginBottom: '20px' }}>
        <ArrowRight size={16} /> {isEnglish ? "Back to Home" : "العودة للرئيسية"}
      </button>
      <div style={{ background: 'var(--surface)', padding: '30px', borderRadius: '16px', border: '1px solid var(--border)' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <Store color="var(--accent)" /> {isEnglish ? "Join the DAWAK Pharmacy Network" : "انضم إلى شبكة صيدليات دواك"}
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '25px' }}>{isEnglish ? "Register your pharmacy to directly receive customer orders and bookings in your area." : "سجّل صيدليتك لتستقبل طلبات وحجوزات العملاء في منطقتك مباشرة."}</p>

        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '12px', borderRadius: '8px', marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Pharmacy Name *" : "اسم الصيدلية *"}</label>
            <input
              type="text"
              required
              placeholder={isEnglish ? "e.g. Al-Shefaa Pharmacy" : "مثال: صيدلية الشفاء"}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Pharmacist / Manager Name *" : "اسم الصيدلي / المسؤول *"}</label>
              <input
                type="text"
                required
                placeholder={isEnglish ? "Pharmacist name" : "اسم الصيدلي المسؤول"}
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Pharmacy License Number *" : "رقم ترخيص الصيدلية *"}</label>
              <input
                type="text"
                required
                placeholder={isEnglish ? "License number" : "رقم الترخيص"}
                value={form.license}
                onChange={(e) => setForm({ ...form, license: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Governorate *" : "المحافظة *"}</label>
              <input
                type="text"
                required
                placeholder={isEnglish ? "Cairo, Giza..." : "القاهرة، الجيزة..."}
                value={form.governorate}
                onChange={(e) => setForm({ ...form, governorate: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Area / District *" : "المنطقة / الحي *"}</label>
              <input
                type="text"
                required
                placeholder={isEnglish ? "e.g. Maadi, Dokki" : "مثال: المعادي، الدقي"}
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Detailed Address *" : "العنوان بالتفصيل *"}</label>
            <input
              type="text"
              required
              placeholder={isEnglish ? "Street name, building number, landmark" : "اسم الشارع، رقم العمارة، أقرب علامة مميزة"}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "Pharmacy Phone *" : "رقم هاتف الصيدلية *"}</label>
              <input
                type="tel"
                required
                placeholder="02XXXXXXXX / 010XXXXXXXX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>{isEnglish ? "WhatsApp Number" : "رقم الواتساب"}</label>
              <input
                type="tel"
                placeholder="010XXXXXXXX"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--background)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
          <button
            type="submit"
            style={{ background: 'var(--accent)', color: '#fff', border: 'none', padding: '14px', borderRadius: '8px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', marginTop: '10px' }}
          >
            {isEnglish ? "Confirm Pharmacy Registration Now" : "تأكيد تسجيل الصيدلية الان"}
          </button>
        </form>
      </div>
    </div>
  );
}
