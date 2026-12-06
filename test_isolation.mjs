export default async function run(page, ui) {
  const results = [];

  // Helper to check if PhoneLoginModal is open
  async function isLoginModalOpen() {
    return page.evaluate(() => {
      const modal = document.querySelector(
        ".phone-login, .phone-login-backdrop",
      );
      return Boolean(modal);
    });
  }

  // 1. Visit #orders as guest (not logged in)
  await page.goto("http://localhost:4173/#orders");
  await page.waitForTimeout(600);

  const guestOrdersData = await page.evaluate(() => {
    const rows = document.querySelectorAll(".order-row-card");
    const banner = document.querySelector(".orders-guest-banner");
    const emptyMsg = document.querySelector(".orders-empty-msg");
    const navCounts = Array.from(
      document.querySelectorAll(".orders-count"),
    ).map((el) => el.textContent.trim());
    return {
      rowCount: rows.length,
      bannerText: banner ? banner.textContent.trim() : null,
      emptyMsgText: emptyMsg ? emptyMsg.textContent.trim() : null,
      navCounts,
    };
  });

  const ordersMessageMatches =
    guestOrdersData.bannerText?.includes(
      "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية",
    ) ||
    guestOrdersData.emptyMsgText?.includes(
      "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية",
    );

  results.push({
    test: "Guest #orders page isolation",
    rowCount: guestOrdersData.rowCount,
    navCounts: guestOrdersData.navCounts,
    messageFound: ordersMessageMatches,
    pass: guestOrdersData.rowCount === 0 && ordersMessageMatches,
  });

  // Click login button in orders page
  await page.evaluate(() => {
    const btn = document.querySelector(
      ".orders-guest-banner button, .orders-empty-msg button",
    );
    if (btn) btn.click();
  });
  await page.waitForTimeout(400);
  const modalOpenFromOrders = await isLoginModalOpen();
  results.push({
    test: "Orders page login button opens PhoneLoginModal",
    modalOpen: modalOpenFromOrders,
    pass: modalOpenFromOrders,
  });

  // Close modal
  await page.evaluate(() => {
    const closeBtn = document.querySelector(".phone-login-close, .modal-close");
    if (closeBtn) closeBtn.click();
  });
  await page.waitForTimeout(400);

  // 2. Visit #reservations as guest
  await page.goto("http://localhost:4173/#reservations");
  await page.waitForTimeout(600);

  const guestReservationsData = await page.evaluate(() => {
    const cards = document.querySelectorAll(".mrz-card");
    const statsValues = Array.from(
      document.querySelectorAll(".mrz-stat-value"),
    ).map((el) => el.textContent.trim());
    const emptyText =
      document.querySelector(".mrz-empty")?.textContent.trim() || "";
    return {
      cardCount: cards.length,
      statsValues,
      emptyText,
    };
  });

  results.push({
    test: "Guest #reservations page isolation",
    cardCount: guestReservationsData.cardCount,
    statsValues: guestReservationsData.statsValues,
    pass:
      guestReservationsData.cardCount === 0 &&
      guestReservationsData.statsValues.every((val) => val === "0"),
  });

  // 3. Simulate logging in as a customer with sample orders/reservations
  await page.evaluate(() => {
    // Set a customer session in customerApi storage
    const testCustomerId = "test_cust_123";
    const testPhone = "01099998888";
    const customerObj = {
      id: testCustomerId,
      fullName: "أحمد محمد",
      phone: testPhone,
      email: "ahmed@example.com",
      addresses: [],
      createdAt: Date.now(),
    };
    const existingCusts = JSON.parse(localStorage.getItem("dawak-customers") || "[]");
    localStorage.setItem("dawak-customers", JSON.stringify([customerObj, ...existingCusts]));

    const customerSession = {
      customerId: testCustomerId,
      phone: testPhone,
      fullName: "أحمد محمد",
      loggedInAt: Date.now(),
    };
    localStorage.setItem(
      "dawak-customer-session",
      JSON.stringify(customerSession),
    );
    localStorage.setItem("dawak_phone", testPhone);
    localStorage.setItem(
      "dawak-session",
      JSON.stringify({ phone: testPhone, loggedInAt: Date.now() }),
    );

    // Add a customer-isolated order
    const sampleOrder = {
      id: 9991,
      orderId: 9991,
      customerId: testCustomerId,
      customer: {
        name: "أحمد محمد",
        phone: testPhone,
        address: "الدقي - الجيزة",
      },
      pharmacyId: 1,
      pharmacy: { id: 1, name: "صيدلية الإسعاف", address: "رمسيس" },
      items: [
        {
          productId: 1,
          name: "بنادول إكسترا",
          quantity: 2,
          unitPrice: 45,
          lineTotal: 90,
        },
      ],
      deliveryAddress: "الدقي - الجيزة",
      deliveryFee: 30,
      total: 120,
      status: "pending",
      createdAt: Date.now(),
    };

    // Add an order belonging to ANOTHER customer (should be hidden from test_cust_123)
    const otherOrder = {
      id: 8881,
      orderId: 8881,
      customerId: "other_cust_456",
      customer: {
        name: "سارة علي",
        phone: "01122223333",
        address: "المعادي",
      },
      pharmacyId: 2,
      pharmacy: { id: 2, name: "صيدلية العزبي", address: "المعادي" },
      items: [
        {
          productId: 2,
          name: "أوجمنتين",
          quantity: 1,
          unitPrice: 80,
          lineTotal: 80,
        },
      ],
      deliveryAddress: "المعادي",
      deliveryFee: 30,
      total: 110,
      status: "pending",
      createdAt: Date.now(),
    };

    localStorage.setItem(
      "dawak-orders",
      JSON.stringify([sampleOrder, otherOrder]),
    );
    window.dispatchEvent(new CustomEvent("dawak-session-change"));
    window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
  });

  // 4. Reload #orders while logged in
  await page.goto("http://localhost:4173/#orders");
  await page.waitForTimeout(600);

  const userOrdersData = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".order-row-card")).map(
      (el) => el.textContent.trim(),
    );
    return {
      count: cards.length,
      cards,
    };
  });

  results.push({
    test: "Logged in user only sees their own order (isolated from other customer)",
    count: userOrdersData.count,
    pass:
      userOrdersData.count === 1 &&
      userOrdersData.cards[0]?.includes("#9991") &&
      !userOrdersData.cards[0]?.includes("#8881"),
  });

  // 5. Simulate Logout
  await page.evaluate(() => {
    // Clear session storage as logout does
    localStorage.removeItem("dawak-customer-session");
    localStorage.removeItem("dawak_phone");
    localStorage.removeItem("dawak-session");
    window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
    window.dispatchEvent(new CustomEvent("dawak:reservations-updated"));
    window.dispatchEvent(new CustomEvent("dawak:session-change"));
    window.dispatchEvent(new CustomEvent("dawak-session-change"));
  });
  await page.waitForTimeout(600);

  const afterLogoutData = await page.evaluate(() => {
    const rows = document.querySelectorAll(".order-row-card");
    const banner = document.querySelector(".orders-guest-banner");
    const emptyMsg = document.querySelector(".orders-empty-msg");
    const navCounts = Array.from(
      document.querySelectorAll(".orders-count"),
    ).map((el) => el.textContent.trim());
    return {
      rowCount: rows.length,
      bannerText: banner ? banner.textContent.trim() : null,
      emptyMsgText: emptyMsg ? emptyMsg.textContent.trim() : null,
      navCounts,
    };
  });

  results.push({
    test: "Immediately after logout: 0 orders shown and prompt displayed",
    rowCount: afterLogoutData.rowCount,
    navCounts: afterLogoutData.navCounts,
    messageFound:
      afterLogoutData.bannerText?.includes(
        "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية",
      ) ||
      afterLogoutData.emptyMsgText?.includes(
        "يرجى تسجيل الدخول لعرض طلباتك السابقة ومتابعة طلباتك الحالية",
      ),
    pass:
      afterLogoutData.rowCount === 0 &&
      afterLogoutData.navCounts.every((c) => c === "0"),
  });

  return results;
}
