// ============================================================
// PharmacyContext — سياق مشترك يوحّد حالة «الصيدلية المختارة»
// و«موقع المستخدم» أثناء التنقل، دون تكرار القراءة/الحفظ في كل صفحة.
// ============================================================

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useEffect,
  useRef,
} from "react";
import {
  STORAGE_KEYS,
  persistOrderSelection,
  readStoredLocation,
  readStoredPharmacy,
  requestGpsLocation,
  readCentralCart,
  writeCentralCart,
  ORDER_DATA_KEYS,
} from "../services/smartOrderService";

const PharmacyContext = createContext(null);

export function PharmacyProvider({ children }) {
  // الصيدلية المختارة للطلب منها — تُستعاد من localStorage
  const [orderPharmacy, setOrderPharmacy] = useState(readStoredPharmacy);
  // آخر اختيار موقع: GPS أو يدوي — يُستعاد عند التنقل بين الصفحات
  const [userLocation, setUserLocation] = useState(readStoredLocation);
  // حالة طلب GPS الحالية
  const [gpsStatus, setGpsStatus] = useState("idle"); // idle | requesting | granted | failed
  const [cart, setCartState] = useState(readCentralCart);
  const cartRef = useRef(cart);
  cartRef.current = cart;

  const setCart = useCallback((nextValue) => {
    const nextCart = typeof nextValue === "function" ? nextValue(cartRef.current) : nextValue;
    const normalized = Array.isArray(nextCart) ? nextCart : [];
    cartRef.current = normalized;
    writeCentralCart(normalized);
    setCartState(normalized);
    return normalized;
  }, []);

  useEffect(() => {
    const syncCart = (event) => {
      const nextCart = event?.detail || readCentralCart();
      cartRef.current = nextCart;
      setCartState(nextCart);
    };
    const syncStorage = (event) => {
      if (event.key !== ORDER_DATA_KEYS.cart) return;
      const nextCart = readCentralCart();
      cartRef.current = nextCart;
      setCartState(nextCart);
    };
    window.addEventListener("dawak:cart-updated", syncCart);
    window.addEventListener("storage", syncStorage);
    return () => {
      window.removeEventListener("dawak:cart-updated", syncCart);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  /** يختار صيدلية للطلب ويحفظها في Context + localStorage. */
  const choosePharmacy = useCallback((pharmacy) => {
    const value = pharmacy?.id
      ? { id: pharmacy.id, name: pharmacy.name || "" }
      : null;
    setOrderPharmacy(value);
    persistOrderSelection({ pharmacy: value });
  }, []);

  /** يحفظ اختيار الموقع (GPS أو يدوي: محافظة/مدينة/حي) ويوحّده في Context + localStorage. */
  const chooseLocation = useCallback((location) => {
    setUserLocation(location);
    persistOrderSelection({ location });
  }, []);

  /**
   * يطلب GPS عند الضغط على «اطلب» فقط.
   * عند الفشل يعيد الفشل ليستخدم الواجهة fallback تحديد المنطقة يدويًا.
   */
  const requestLocationGps = useCallback(
    async (options) => {
      setGpsStatus("requesting");
      try {
        const coords = await requestGpsLocation(options);
        chooseLocation({ mode: "gps", ...coords });
        setGpsStatus("granted");
        return coords;
      } catch (error) {
        setGpsStatus("failed");
        throw error;
      }
    },
    [chooseLocation],
  );

  /** مسح الاختيارات (خروج/تغيير منطقة). */
  const clearOrderSelection = useCallback(() => {
    setOrderPharmacy(null);
    setUserLocation(null);
    setGpsStatus("idle");
    try {
      localStorage.removeItem(STORAGE_KEYS.selectedPharmacy);
      localStorage.removeItem(STORAGE_KEYS.locationChoice);
    } catch {
      /* التخزين غير متاح */
    }
  }, []);

  const value = useMemo(
    () => ({
      orderPharmacy,
      userLocation,
      gpsStatus,
      cart,
      setCart,
      choosePharmacy,
      chooseLocation,
      requestLocationGps,
      clearOrderSelection,
      // ثوابت للتخزين عند الحاجة خارج السياق
      storageKeys: STORAGE_KEYS,
    }),
    [
      orderPharmacy,
      userLocation,
      gpsStatus,
      cart,
      setCart,
      choosePharmacy,
      chooseLocation,
      requestLocationGps,
      clearOrderSelection,
    ],
  );

  return (
    <PharmacyContext.Provider value={value}>
      {children}
    </PharmacyContext.Provider>
  );
}

/** خطاف استخدام السياق — يرمي خطأً لو استُخدم خارج المزوّد. */
export function usePharmacy() {
  const context = useContext(PharmacyContext);
  if (!context) {
    throw new Error("usePharmacy يجب أن يُستخدم داخل PharmacyProvider");
  }
  return context;
}
