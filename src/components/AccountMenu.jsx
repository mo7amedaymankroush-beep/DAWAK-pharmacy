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
import { shortName } from "../api/customerApi";
import "./account-menu.css";

// زر الحساب بعد تسجيل الدخول: يعرض اسم العميل ويفتح صفحة الحساب مباشرة
export default function AccountMenu({
  customer = null,
  phone = "",
  name = "",
  onOpenProfile,
  onOpenSection,
  onLogout,
}) {
  const displayName = name || customer?.fullName || "";
  const label = shortName(displayName) || formatPhone(phone) || "حسابي";
  const initial = (displayName || label || "د").trim().charAt(0);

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
