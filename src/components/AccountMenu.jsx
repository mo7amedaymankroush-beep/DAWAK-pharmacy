import {
  ChevronDown,
  ClipboardList,
  FileText,
  LogOut,
  MessageSquareText,
  Settings2,
  UserRound,
} from "lucide-react";
import { formatPhone } from "../api/sessionApi";
import {
  shortName,
  readSession as readCustomerSession,
  getCustomerById,
} from "../api/customerApi";
import { isPlatformAdminPhone, PLATFORM_ADMIN_NAME } from "../api/authService";
import "./account-menu.css";

// زر الحساب في الهيدر: يعرض اسم العميل عند الدخول، أو "تسجيل دخول" عند عدم وجود مستخدم مسجل
export default function AccountMenu({
  customer = null,
  phone = "",
  name = "",
  onOpenProfile,
  onOpenSection,
  onLogout,
  onLogin,
}) {
  const session = readCustomerSession();
  const currentCustomer =
    customer || (session?.customerId ? getCustomerById(session.customerId) : null);
  const currentPhone = phone || session?.phone || "";
  const displayName = name || currentCustomer?.fullName || "";
  const hasUser = Boolean(currentCustomer || currentPhone || displayName);

  if (!hasUser) {
    return (
      <div className="account-menu">
        <button
          type="button"
          className="account-button dynamic-btn"
          aria-label="تسجيل دخول"
          title="تسجيل دخول"
          onClick={() => (onLogin ? onLogin() : onOpenProfile?.())}
        >
          <UserRound size={18} />
          <span>تسجيل دخول</span>
        </button>
      </div>
    );
  }

  // مدير المنصة: يظهر اسمه المعتمد فقط داخل صفحات الأدمن
  const isPlatformAdmin =
    window.location.hash.startsWith("#admin") &&
    (isPlatformAdminPhone(currentPhone) ||
      isPlatformAdminPhone(currentCustomer?.phone || ""));
  const label = isPlatformAdmin
    ? PLATFORM_ADMIN_NAME
    : shortName(displayName) || formatPhone(currentPhone) || "حسابي";
  const initial = isPlatformAdmin
    ? PLATFORM_ADMIN_NAME.charAt(0)
    : (displayName || label || "د").trim().charAt(0);

  function go(section) {
    if (onOpenSection) onOpenSection(section);
    else onOpenProfile?.();
  }

  return (
    <div className="account-menu">
      <button
        type="button"
        className="account-button dynamic-btn account-button--signed"
        aria-label={`فتح صفحة حساب ${displayName || formatPhone(phone) || "العميل"}`}
        title="صفحة حسابي"
        onClick={() => onOpenProfile?.()}
      >
        <span className="account-avatar" aria-hidden="true">
          {initial}
          <UserRound size={12} className="account-avatar-icon" />
        </span>
        <span className="account-label" title={displayName || undefined}>
          {label}
        </span>
        <ChevronDown size={14} className="account-caret" aria-hidden="true" />
      </button>

      {/* قائمة مختصرة للوصول السريع لأقسام الحساب */}
      <div className="account-quick" role="menu" aria-label="أقسام الحساب">
        <button type="button" role="menuitem" onClick={() => go("personal")}>
          <UserRound size={14} aria-hidden="true" />
          حسابي
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => go("prescriptions")}
        >
          <FileText size={14} aria-hidden="true" />
          روشتاتي
        </button>
        <button type="button" role="menuitem" onClick={() => go("orders")}>
          <ClipboardList size={14} aria-hidden="true" />
          طلباتي
        </button>
        <button type="button" role="menuitem" onClick={() => go("consultations")}>
          <MessageSquareText size={14} aria-hidden="true" />
          استشاراتي
        </button>
        <button type="button" role="menuitem" onClick={() => go("personal")}>
          <Settings2 size={14} aria-hidden="true" />
          البيانات والعناوين
        </button>
        <button
          type="button"
          role="menuitem"
          className="account-menu-logout"
          onClick={onLogout}
        >
          <LogOut size={14} aria-hidden="true" />
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}
