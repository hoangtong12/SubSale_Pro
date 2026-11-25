
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Zap,
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  LogOut,
  Shield,
  RefreshCw,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";
import { api, getToken } from "./api";

function App() {
  const [user, setUser] = useState(null);
  const [catalog, setCatalog] = useState({
    platforms: [],
    categories: [],
    packages: [],
  });
  const [orders, setOrders] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState("home");
  const [mobile, setMobile] = useState(false);

  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState("login");

  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedPackage, setSelectedPackage] = useState("");
  const [target, setTarget] = useState("");
  const [quantity, setQuantity] = useState(1000);

  const [depositAmount, setDepositAmount] = useState(50000);
  const [deposit, setDeposit] = useState(null);

  const [adminPlatform, setAdminPlatform] = useState("");
  const [adminCategory, setAdminCategory] = useState("");
  const [adminPkg, setAdminPkg] = useState({
    name: "",
    pricePer1000: 10000,
    minQuantity: 100,
    maxQuantity: 100000,
    estimatedMinutes: 1440,
    warrantyDays: 0,
    description: "",
  });

  const flash = (message) => {
    setNotice(message);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function refresh() {
    if (!getToken()) return;

    try {
      const me = await api("/auth/me");
      setUser(me.user);

      const c = await api("/catalog");
      setCatalog(c);

      const o = await api("/orders");
      setOrders(o);

      const w = await api("/wallet");
      setTransactions(w.transactions || []);
    } catch (error) {
      localStorage.removeItem("ss_token");
      setUser(null);
      flash(error.message || "Phiên đăng nhập không hợp lệ.");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function submitAuth(event) {
    event.preventDefault();

    if (mode === "login" && !identity.trim()) {
      flash("Vui lòng nhập tên đăng nhập hoặc email.");
      return;
    }

    if (mode === "register" && !username.trim()) {
      flash("Vui lòng nhập tên đăng nhập.");
      return;
    }

    setLoading(true);

    try {
      const body =
        mode === "login"
          ? { identity: identity.trim(), password }
          : {
              username: username.trim(),
              email: email.trim(),
              password,
            };

      const data = await api(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(body),
      });

      localStorage.setItem("ss_token", data.token);
      setUser(data.user);

      await refresh();

      setPage("home");
      flash(mode === "login" ? "Đăng nhập thành công." : "Đăng ký thành công.");
    } catch (error) {
      flash(error.message || "Không thể xác thực tài khoản.");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("ss_token");
    setUser(null);
    setDeposit(null);
    setPage("home");
    setOrders([]);
    setTransactions([]);
    flash("Bạn đã đăng xuất.");
  }

  const categories = useMemo(
    () =>
      catalog.categories.filter(
        (item) => String(item.platform) === String(selectedPlatform)
      ),
    [catalog, selectedPlatform]
  );

  const packages = useMemo(
    () =>
      catalog.packages.filter(
        (item) => String(item.category) === String(selectedCategory)
      ),
    [catalog, selectedCategory]
  );

  const currentPkg = catalog.packages.find(
    (item) => item._id === selectedPackage
  );

  const money = (value) =>
    Number(value || 0).toLocaleString("vi-VN") + "đ";

  async function placeOrder(event) {
    event.preventDefault();

    try {
      const data = await api("/orders", {
        method: "POST",
        body: JSON.stringify({
          packageId: selectedPackage,
          targetUrl: target,
          quantity: Number(quantity),
        }),
      });

      flash("Đã tạo đơn hàng. Trạng thái: " + data.order.status);
      setTarget("");
      await refresh();
    } catch (error) {
      flash(error.message);
    }
  }

  async function createDeposit(event) {
    event.preventDefault();

    if (Number(depositAmount) < 50000) {
      flash("Số tiền nạp tối thiểu là 50.000đ.");
      return;
    }

    try {
      const data = await api("/deposits", {
        method: "POST",
        body: JSON.stringify({
          amount: Number(depositAmount),
        }),
      });

      setDeposit(data);
      flash("Đã tạo yêu cầu nạp tiền.");
    } catch (error) {
      flash(error.message);
    }
  }

  async function adminCreatePlatform(event) {
    event.preventDefault();

    try {
      await api("/admin/platforms", {
        method: "POST",
        body: JSON.stringify({
          name: adminPlatform,
        }),
      });

      setAdminPlatform("");
      flash("Đã thêm nền tảng.");
      await refresh();
    } catch (error) {
      flash(error.message);
    }
  }

  async function adminCreateCategory(event) {
    event.preventDefault();

    try {
      await api("/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          platformId: selectedPlatform,
          name: adminCategory,
        }),
      });

      setAdminCategory("");
      flash("Đã thêm danh mục.");
      await refresh();
    } catch (error) {
      flash(error.message);
    }
  }

  async function adminCreatePackage(event) {
    event.preventDefault();

    try {
      await api("/admin/packages", {
        method: "POST",
        body: JSON.stringify({
          ...adminPkg,
          category: selectedCategory,
          pricePer1000: Number(adminPkg.pricePer1000),
          minQuantity: Number(adminPkg.minQuantity),
          maxQuantity: Number(adminPkg.maxQuantity),
          estimatedMinutes: Number(adminPkg.estimatedMinutes),
          warrantyDays: Number(adminPkg.warrantyDays),
        }),
      });

      flash("Đã thêm gói dịch vụ.");
      await refresh();
    } catch (error) {
      flash(error.message);
    }
  }

  async function adminStatus(id, status) {
    try {
      await api(`/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      flash("Đã cập nhật đơn.");
      await refresh();
    } catch (error) {
      flash(error.message);
    }
  }

  const nav = [
    ["home", "Tổng quan", LayoutDashboard],
    ["services", "Đặt dịch vụ", ShoppingBag],
    ["orders", "Đơn hàng", RefreshCw],
    ["wallet", "Ví tiền", Wallet],
    ...(user?.role === "admin" ? [["admin", "Quản trị", Shield]] : []),
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Zap size={20} />
          </span>
          SubSale<span className="brand-accent">.Pro</span>
        </Link>

        <div className="top-actions">
          {user ? (
            <>
              <span className="balance-pill">{money(user.balance)}</span>
              <span className="user-chip">{user.username}</span>

              <button
                className="icon-btn"
                onClick={logout}
                title="Đăng xuất"
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <button
              className="btn btn-primary"
              onClick={() => setPage("auth")}
            >
              Đăng nhập
            </button>
          )}

          <button
            className="icon-btn mobile-toggle"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <div className="layout">
        {user && (
          <aside className={`sidebar ${mobile ? "open" : ""}`}>
            <div className="side-label">WORKSPACE</div>

            {nav.map(([key, label, Icon]) => (
              <button
                key={key}
                className={`nav-item ${page === key ? "active" : ""}`}
                onClick={() => {
                  setPage(key);
                  setMobile(false);
                }}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}

            <div className="side-bottom">
              <span className="online-dot" />
              Hệ thống sẵn sàng
            </div>
          </aside>
        )}

        <main className="main-content">
          {notice && (
            <div className="notice" onClick={() => setNotice("")}>
              {notice}
              <button type="button">×</button>
            </div>
          )}

          {!user && page !== "auth" && (
            <section className="hero">
              <div className="eyebrow">
                <span className="online-dot" />
                SOCIAL GROWTH PLATFORM
              </div>

              <h1>
                Phát triển hiện diện
                <br />
                <span className="gradient-text">số của bạn.</span>
              </h1>

              <p>
                Quản lý chiến dịch truyền thông, theo dõi đơn hàng và ngân sách
                trên một nền tảng tập trung.
              </p>

              <button
                className="btn btn-primary"
                onClick={() => setPage("auth")}
              >
                Bắt đầu ngay <ArrowUpRight size={17} />
              </button>

              <div className="hero-stats">
                <div>
                  <b>01</b>
                  <small>Quản lý tập trung</small>
                </div>
                <div>
                  <b>24/7</b>
                  <small>Theo dõi đơn hàng</small>
                </div>
                <div>
                  <b>Secure</b>
                  <small>Giao dịch minh bạch</small>
                </div>
              </div>
            </section>
          )}

          {page === "auth" && !user && (
            <section className="auth-wrap">
              <div className="panel auth-panel">
                <div className="eyebrow">SUBSALE ACCOUNT</div>

                <h2>
                  {mode === "login"
                    ? "Chào mừng trở lại"
                    : "Tạo tài khoản mới"}
                </h2>

                <p className="muted">
                  Đăng nhập để quản lý dịch vụ và giao dịch.
                </p>

                <form
                  onSubmit={submitAuth}
                  className="form-stack"
                >
                  {mode === "register" && (
                    <>
                      <label>
                        Tên đăng nhập
                        <input
                          value={username}
                          onChange={(event) =>
                            setUsername(event.target.value)
                          }
                          minLength="3"
                          required
                        />
                      </label>

                      <label>
                        Email
                        <input
                          type="email"
                          value={email}
                          onChange={(event) =>
                            setEmail(event.target.value)
                          }
                          required
                        />
                      </label>
                    </>
                  )}

                  {mode === "login" && (
                    <label>
                      Tên đăng nhập hoặc Email
                      <input
                        value={identity}
                        onChange={(event) =>
                          setIdentity(event.target.value)
                        }
                        autoComplete="username"
                        required
                      />
                    </label>
                  )}

                  <label>
                    Mật khẩu
                    <input
                      type="password"
                      value={password}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      autoComplete={
                        mode === "login"
                          ? "current-password"
                          : "new-password"
                      }
                      minLength={mode === "register" ? 8 : undefined}
                      required
                    />
                  </label>

                  <button
                    className="btn btn-primary full"
                    disabled={loading}
                  >
                    {loading
                      ? "Đang xử lý..."
                      : mode === "login"
                      ? "Đăng nhập"
                      : "Đăng ký"}
                  </button>
                </form>

                <p className="switch-auth">
                  {mode === "login"
                    ? "Chưa có tài khoản?"
                    : "Đã có tài khoản?"}

                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === "login" ? "register" : "login");
                      setPassword("");
                      setNotice("");
                    }}
                  >
                    {mode === "login" ? "Đăng ký" : "Đăng nhập"}
                  </button>
                </p>
              </div>
            </section>
          )}

          {user && page === "home" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">OVERVIEW</div>
                  <h1>Tổng quan</h1>
                  <p className="muted">
                    Xin chào {user.username}, đây là tình hình tài khoản của
                    bạn.
                  </p>
                </div>

                <button className="btn btn-outline" onClick={refresh}>
                  <RefreshCw size={16} /> Làm mới
                </button>
              </div>

              <div className="stats-grid">
                <Stat
                  label="Số dư khả dụng"
                  value={money(user.balance)}
                  icon={<Wallet />}
                />

                <Stat
                  label="Tổng đơn hàng"
                  value={orders.length}
                  icon={<ShoppingBag />}
                />

                <Stat
                  label="Giao dịch"
                  value={transactions.length}
                  icon={<RefreshCw />}
                />
              </div>

              <div className="panel">
                <div className="panel-head">
                  <h3>Đơn hàng gần đây</h3>
                  <button
                    className="text-btn"
                    onClick={() => setPage("orders")}
                  >
                    Xem tất cả
                  </button>
                </div>

                <OrderTable
                  orders={orders.slice(0, 5)}
                  money={money}
                />
              </div>
            </>
          )}

          {user && page === "services" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">SERVICE CATALOG</div>
                  <h1>Đặt dịch vụ</h1>
                  <p className="muted">
                    Chọn nền tảng, danh mục và gói phù hợp.
                  </p>
                </div>
              </div>

              <div className="two-col">
                <section className="panel">
                  <h3>Thông tin đơn hàng</h3>

                  <form className="form-stack" onSubmit={placeOrder}>
                    <label>
                      Nền tảng
                      <select
                        value={selectedPlatform}
                        onChange={(event) => {
                          setSelectedPlatform(event.target.value);
                          setSelectedCategory("");
                          setSelectedPackage("");
                        }}
                        required
                      >
                        <option value="">Chọn nền tảng</option>
                        {catalog.platforms.map((item) => (
                          <option value={item._id} key={item._id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Danh mục
                      <select
                        value={selectedCategory}
                        onChange={(event) => {
                          setSelectedCategory(event.target.value);
                          setSelectedPackage("");
                        }}
                        required
                      >
                        <option value="">Chọn danh mục</option>
                        {categories.map((item) => (
                          <option value={item._id} key={item._id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Gói dịch vụ
                      <select
                        value={selectedPackage}
                        onChange={(event) =>
                          setSelectedPackage(event.target.value)
                        }
                        required
                      >
                        <option value="">Chọn gói</option>
                        {packages.map((item) => (
                          <option value={item._id} key={item._id}>
                            {item.name} · {money(item.pricePer1000)}/1000
                          </option>
                        ))}
                      </select>
                    </label>

                    {currentPkg && (
                      <div className="package-info">
                        <b>{currentPkg.name}</b>
                        <span>
                          Giá: {money(currentPkg.pricePer1000)} / 1.000
                        </span>
                        <span>
                          Số lượng:{" "}
                          {currentPkg.minQuantity.toLocaleString()} –{" "}
                          {currentPkg.maxQuantity.toLocaleString()}
                        </span>
                        <span>
                          Thời gian dự kiến: {currentPkg.estimatedMinutes} phút
                        </span>
                        <span>
                          Bảo hành:{" "}
                          {currentPkg.warrantyDays
                            ? `${currentPkg.warrantyDays} ngày`
                            : "Không bảo hành"}
                        </span>
                      </div>
                    )}

                    <label>
                      Đường dẫn mục tiêu
                      <input
                        type="url"
                        value={target}
                        onChange={(event) => setTarget(event.target.value)}
                        placeholder="https://..."
                        required
                      />
                    </label>

                    <label>
                      Số lượng
                      <input
                        type="number"
                        min={currentPkg?.minQuantity || 1}
                        max={currentPkg?.maxQuantity || 100000}
                        value={quantity}
                        onChange={(event) =>
                          setQuantity(event.target.value)
                        }
                        required
                      />
                    </label>

                    <div className="total-row">
                      <span>Tạm tính</span>
                      <b>
                        {money(
                          currentPkg
                            ? Math.ceil(
                                (currentPkg.pricePer1000 *
                                  Number(quantity)) /
                                  1000
                              )
                            : 0
                        )}
                      </b>
                    </div>

                    <button
                      className="btn btn-primary full"
                      disabled={!currentPkg}
                    >
                      Xác nhận đặt đơn
                    </button>
                  </form>
                </section>

                <section className="panel">
                  <h3>Lưu ý đặt dịch vụ</h3>
                  <ul className="help-list">
                    <li>Kiểm tra kỹ đường dẫn trước khi đặt.</li>
                    <li>Đọc điều kiện và chính sách bảo hành của từng gói.</li>
                    <li>
                      Thời gian hoàn thành chỉ là ước tính, có thể thay đổi.
                    </li>
                    <li>
                      Chỉ đặt dịch vụ có sự đồng ý và phù hợp chính sách nền
                      tảng.
                    </li>
                  </ul>
                </section>
              </div>
            </>
          )}

          {user && page === "orders" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">ORDER CENTER</div>
                  <h1>Đơn hàng</h1>
                </div>

                <button className="btn btn-outline" onClick={refresh}>
                  <RefreshCw size={16} /> Làm mới
                </button>
              </div>

              <div className="panel">
                <OrderTable
                  orders={orders}
                  money={money}
                  admin={user.role === "admin"}
                  onStatus={adminStatus}
                />
              </div>
            </>
          )}

          {user && page === "wallet" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">WALLET</div>
                  <h1>Ví tiền</h1>
                </div>
              </div>

              <div className="two-col">
                <section className="panel">
                  <div className="eyebrow">AVAILABLE BALANCE</div>
                  <h2 className="wallet-number">{money(user.balance)}</h2>

                  <form className="form-stack" onSubmit={createDeposit}>
                    <label>
                      Số tiền nạp (tối thiểu 50.000đ)
                      <input
                        type="number"
                        min="50000"
                        step="1000"
                        value={depositAmount}
                        onChange={(event) =>
                          setDepositAmount(event.target.value)
                        }
                        required
                      />
                    </label>

                    <div className="quick-amounts">
                      {[50000, 100000, 200000, 500000, 1000000].map(
                        (amount) => (
                          <button
                            type="button"
                            key={amount}
                            onClick={() => setDepositAmount(amount)}
                          >
                            {amount.toLocaleString("vi-VN")}
                          </button>
                        )
                      )}
                    </div>

                    <button className="btn btn-primary full">
                      Tạo mã QR nạp tiền
                    </button>
                  </form>

                  {deposit && (
                    <div className="qr-box">
                      <img src={deposit.qrUrl} alt="VietQR payment" />
                      <b>{money(deposit.amount)}</b>
                      <code>{deposit.addInfo}</code>
                      <small>
                        Vietcombank · {deposit.bank?.account}
                      </small>
                      <p className="muted">
                        Chuyển khoản đúng số tiền và nội dung. Số dư chỉ tăng
                        sau khi hệ thống nhận webhook xác thực.
                      </p>
                    </div>
                  )}
                </section>

                <section className="panel">
                  <h3>Lịch sử giao dịch</h3>

                  {transactions.length > 0 ? (
                    transactions.map((transaction) => (
                      <div
                        className="transaction"
                        key={transaction._id}
                      >
                        <div>
                          <b>
                            {transaction.description || transaction.type}
                          </b>
                          <small>
                            {new Date(
                              transaction.createdAt
                            ).toLocaleString("vi-VN")}{" "}
                            · {transaction.status}
                          </small>
                        </div>

                        <strong
                          className={
                            transaction.amount > 0 ? "positive" : ""
                          }
                        >
                          {money(transaction.amount)}
                        </strong>
                      </div>
                    ))
                  ) : (
                    <Empty text="Chưa có giao dịch." />
                  )}
                </section>
              </div>
            </>
          )}

          {user && page === "admin" && user.role === "admin" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">CONTROL CENTER</div>
                  <h1>Quản trị hệ thống</h1>
                  <p className="muted">
                    Quản lý nền tảng, danh mục và gói dịch vụ.
                  </p>
                </div>
              </div>

              <div className="two-col">
                <section className="panel">
                  <h3>Thêm nền tảng</h3>

                  <form
                    className="form-stack"
                    onSubmit={adminCreatePlatform}
                  >
                    <label>
                      Tên nền tảng
                      <input
                        value={adminPlatform}
                        onChange={(event) =>
                          setAdminPlatform(event.target.value)
                        }
                        required
                      />
                    </label>

                    <button className="btn btn-primary">
                      Thêm nền tảng
                    </button>
                  </form>

                  <hr />

                  <h3>Thêm danh mục</h3>

                  <form
                    className="form-stack"
                    onSubmit={adminCreateCategory}
                  >
                    <label>
                      Nền tảng
                      <select
                        value={selectedPlatform}
                        onChange={(event) =>
                          setSelectedPlatform(event.target.value)
                        }
                        required
                      >
                        <option value="">Chọn</option>
                        {catalog.platforms.map((platform) => (
                          <option
                            key={platform._id}
                            value={platform._id}
                          >
                            {platform.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Tên danh mục
                      <input
                        value={adminCategory}
                        onChange={(event) =>
                          setAdminCategory(event.target.value)
                        }
                        required
                      />
                    </label>

                    <button className="btn btn-outline">
                      Thêm danh mục
                    </button>
                  </form>
                </section>

                <section className="panel">
                  <h3>Thêm gói dịch vụ</h3>

                  <form
                    className="form-stack"
                    onSubmit={adminCreatePackage}
                  >
                    <label>
                      Danh mục
                      <select
                        value={selectedCategory}
                        onChange={(event) =>
                          setSelectedCategory(event.target.value)
                        }
                        required
                      >
                        <option value="">Chọn danh mục</option>
                        {catalog.categories.map((category) => (
                          <option
                            key={category._id}
                            value={category._id}
                          >
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    {[
                      ["name", "Tên gói", "text"],
                      ["pricePer1000", "Giá / 1.000", "number"],
                      ["minQuantity", "Số lượng tối thiểu", "number"],
                      ["maxQuantity", "Số lượng tối đa", "number"],
                      ["estimatedMinutes", "Thời gian (phút)", "number"],
                      ["warrantyDays", "Bảo hành (ngày, 0 = không)", "number"],
                      ["description", "Mô tả", "text"],
                    ].map(([key, label, type]) => (
                      <label key={key}>
                        {label}
                        <input
                          type={type}
                          value={adminPkg[key]}
                          onChange={(event) =>
                            setAdminPkg({
                              ...adminPkg,
                              [key]:
                                type === "number"
                                  ? Number(event.target.value)
                                  : event.target.value,
                            })
                          }
                        />
                      </label>
                    ))}

                    <button className="btn btn-primary">
                      Tạo gói
                    </button>
                  </form>
                </section>
              </div>

              <div className="panel">
                <h3>Gói dịch vụ hiện có</h3>

                {catalog.packages.map((item) => (
                  <div className="transaction" key={item._id}>
                    <div>
                      <b>{item.name}</b>
                      <small>
                        {money(item.pricePer1000)}/1000 · min{" "}
                        {item.minQuantity} · {item.warrantyDays} ngày bảo hành
                      </small>
                    </div>

                    <span>
                      {item.active ? "Đang bật" : "Đã tắt"}
                    </span>

                    <button
                      className="text-btn"
                      onClick={async () => {
                        try {
                          await api(`/admin/packages/${item._id}`, {
                            method: "PATCH",
                            body: JSON.stringify({
                              active: !item.active,
                            }),
                          });

                          await refresh();
                          flash("Đã cập nhật trạng thái gói dịch vụ.");
                        } catch (error) {
                          flash(error.message);
                        }
                      }}
                    >
                      {item.active ? "Tắt" : "Bật"}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      <footer>
        © {new Date().getFullYear()} SubSale.Pro
        <span>Built for transparent campaign management.</span>
      </footer>
    </div>
  );
}

function Stat({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function Empty({ text }) {
  return <div className="empty">{text}</div>;
}

function OrderTable({ orders, money, admin, onStatus }) {
  if (!orders.length) {
    return <Empty text="Chưa có đơn hàng." />;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Mã đơn</th>
            <th>Dịch vụ</th>
            <th>Số lượng</th>
            <th>Giá trị</th>
            <th>Trạng thái</th>
            {admin && <th>Thao tác</th>}
          </tr>
        </thead>

        <tbody>
          {orders.map((order) => (
            <tr key={order._id}>
              <td>#{String(order._id).slice(-7)}</td>
              <td>{order.packageName}</td>
              <td>{order.quantity?.toLocaleString("vi-VN")}</td>
              <td>{money(order.total)}</td>
              <td>
                <span className={`status status-${order.status}`}>
                  {order.status}
                </span>
              </td>

              {admin && (
                <td>
                  <select
                    value={order.status}
                    onChange={(event) =>
                      onStatus(order._id, event.target.value)
                    }
                  >
                    {[
                      "pending",
                      "processing",
                      "completed",
                      "partial",
                      "canceled",
                      "refunded",
                    ].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
