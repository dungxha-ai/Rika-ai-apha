/* ===================================================================
   PLANNER 3D MODULE (Standalone & Self-Connecting)
   - Tự động gắn #planner3dModal vào DOM nếu chưa có trong HTML
   - Tự động kết nối với Script.js (toast, modal, AI hub) hoặc chạy độc lập
   - Đăng ký window.openPlanner3D, window.initPlanner3DUIBindings & RikaModules.planner3d
   =================================================================== */
(function (global) {
  "use strict";

  const _$ = (sel, root = document) => (typeof global.$ === "function" ? global.$(sel, root) : root.querySelector(sel));
  const _$$ = (sel, root = document) => (typeof global.$$ === "function" ? global.$$(sel, root) : Array.from(root.querySelectorAll(sel)));
  const _showToast = (msg) => {
    if (typeof global.showToast === "function") return global.showToast(msg);
    console.info("[Planner3D]", msg);
  };
  const _openModal = (id) => {
    if (typeof global.openModal === "function") return global.openModal(id);
    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");
  };
  const _closeModal = (id) => {
    if (typeof global.closeModal === "function") return global.closeModal(id);
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  };

  const P3D_MODAL_HTML = "<div id=\"planner3dModal\" class=\"modal hidden\">\n    <div class=\"modal-backdrop\" data-close=\"planner3dModal\"></div>\n    <section class=\"modal-card modal-planner3d\">\n      <header class=\"p3d-topbar\">\n        <div class=\"p3d-brand\">\n          <span class=\"p3d-logo\" aria-hidden=\"true\">3D</span>\n          <div>\n            <h2>Thiết kế 3D</h2>\n            <p id=\"p3dSubtitle\">Kéo thả &amp; chỉnh sửa khối 3D tự do</p>\n          </div>\n        </div>\n\n        <div class=\"p3d-mode-switch\" role=\"group\" aria-label=\"Chế độ xem\">\n          <button id=\"p3dView3D\" class=\"p3d-seg is-on\" type=\"button\" title=\"Góc nhìn 3D\">3D</button>\n          <button id=\"p3dView2D\" class=\"p3d-seg\" type=\"button\" title=\"Mặt bằng 2D từ trên xuống\">2D</button>\n        </div>\n\n        <div class=\"p3d-top-actions\">\n          <button id=\"p3dUndo\" class=\"p3d-icon-btn\" type=\"button\" title=\"Hoàn tác (Ctrl+Z)\" aria-label=\"Hoàn tác\">↶</button>\n          <button id=\"p3dRedo\" class=\"p3d-icon-btn\" type=\"button\" title=\"Làm lại (Ctrl+Y)\" aria-label=\"Làm lại\">↷</button>\n          <button id=\"p3dSnap\" class=\"p3d-chip-btn is-on\" type=\"button\" title=\"Bắt lưới 0.25m\">⊞ Lưới</button>\n          <button id=\"p3dFocusBtn\" class=\"p3d-chip-btn\" type=\"button\" title=\"Căn giữa camera vào thiết kế\">Căn giữa</button>\n          <button id=\"p3dTemplateBtn\" class=\"p3d-chip-btn\" type=\"button\" title=\"Nạp khu phố mẫu\">Khu phố</button>\n          <button id=\"p3dClearBtn\" class=\"p3d-chip-btn\" type=\"button\" title=\"Xóa toàn bộ cảnh\">Xóa hết</button>\n          <button id=\"p3dExportGlb\" class=\"p3d-chip-btn\" type=\"button\" title=\"Xuất file 3D (.glb)\">GLB</button>\n          <button id=\"p3dShot\" class=\"p3d-chip-btn\" type=\"button\" title=\"Chụp ảnh 3D (.png)\">Chụp</button>\n          <button class=\"icon-btn\" type=\"button\" data-close=\"planner3dModal\" aria-label=\"Đóng\">×</button>\n        </div>\n      </header>\n\n      <div class=\"p3d-workspace hide-left hide-right\" id=\"p3dWorkspace\">\n        <!-- Cột trái: Thư viện khối 3D có sẵn -->\n        <aside class=\"p3d-catalog\" id=\"p3dCatalog\">\n          <div class=\"p3d-cat-tabs\" id=\"p3dCatTabs\" role=\"tablist\">\n            <button class=\"p3d-cat-tab is-on\" type=\"button\" data-cat=\"shapes\">Khối</button>\n            <button class=\"p3d-cat-tab\" type=\"button\" data-cat=\"arch\">Kiến trúc</button>\n            <button class=\"p3d-cat-tab\" type=\"button\" data-cat=\"furniture\">Nội thất</button>\n            <button class=\"p3d-cat-tab\" type=\"button\" data-cat=\"decor\">Trang trí</button>\n            <button class=\"p3d-cat-tab\" type=\"button\" data-cat=\"objects\">Đồ vật</button><button class=\"p3d-cat-tab\" type=\"button\" data-cat=\"interactive\">T\u01b0\u01a1ng t\u00e1c</button>\n          </div>\n          <div class=\"p3d-cat-grid\" id=\"p3dCatGrid\"></div>\n        </aside>\n\n        <!-- Vùng 3D Canvas ở giữa -->\n        <div class=\"p3d-viewport\" id=\"p3dViewport\">\n          <canvas id=\"p3dCanvas\"></canvas>\n          <div id=\"p3dLoading\" class=\"p3d-loading\">Đang khởi tạo không gian 3D…</div>\n\n          <!-- Nút mũi tên bật/ẩn menu 2 bên -->\n          <button id=\"p3dToggleLeft\" class=\"p3d-side-arrow left\" type=\"button\" title=\"Mở / Ẩn thư viện khối\" aria-label=\"Mở thư viện khối\">›</button>\n          <button id=\"p3dToggleRight\" class=\"p3d-side-arrow right\" type=\"button\" title=\"Mở / Ẩn bảng thuộc tính\" aria-label=\"Mở bảng thuộc tính\">‹</button>\n\n          <!-- Thanh công cụ nổi: Chế độ Camera + Chỉnh khối -->\n          <div class=\"p3d-floating-bars\">\n            <div class=\"p3d-cam-bar\" role=\"toolbar\" aria-label=\"Điều khiển camera\">\n              <button class=\"p3d-cam-btn is-on\" type=\"button\" data-cmode=\"edit\" title=\"Chọn &amp; kéo thanh hướng khối\">\n                <small>Chỉnh khối</small>\n              </button>\n              <button class=\"p3d-cam-btn\" type=\"button\" data-cmode=\"rotate\" title=\"Ấn để xoay camera\">\n                <small>Xoay cam</small>\n              </button>\n              <button class=\"p3d-cam-btn\" type=\"button\" data-cmode=\"pan\" title=\"Ấn để di chuyển camera\">\n                <small>Di chuyển cam</small>\n              </button>\n            </div>\n\n            <div class=\"p3d-gizmo-bar\" role=\"toolbar\" aria-label=\"Công cụ chỉnh sửa\">\n              <button class=\"p3d-tool is-on\" type=\"button\" data-tmode=\"translate\" title=\"Di chuyển khối (W)\">\n                <span>✥</span><small>Di chuyển</small>\n              </button>\n              <button class=\"p3d-tool\" type=\"button\" data-tmode=\"rotate\" title=\"Xoay khối (E)\">\n                <span>⟳</span><small>Xoay</small>\n              </button>\n              <button class=\"p3d-tool\" type=\"button\" data-tmode=\"scale\" title=\"Kích thước khối (R)\">\n                <span>⤢</span><small>Tỉ lệ</small>\n              </button>\n            </div>\n          </div>\n\n          <div class=\"p3d-viewport-hint\" id=\"p3dHint\">\n            Chọn chế độ Camera hoặc chạm khối &amp; kéo thanh hướng xanh đỏ\n          </div>\n\n          <!-- Nút tròn gọi AI thiết kế 3D ở góc -->\n          <button id=\"p3dAiFab\" class=\"p3d-ai-fab\" type=\"button\" title=\"Gọi AI thiết kế 3D giúp bạn\" aria-label=\"Gọi AI thiết kế 3D\">\n            <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 2.5c.7 4.4 4.1 7.8 8.5 8.5-4.4.7-7.8 4.1-8.5 8.5-.7-4.4-4.1-7.8-8.5-8.5 4.4-.7 7.8-4.1 8.5-8.5Z\"/></svg>\n          </button>\n\n          <div id=\"p3dAiPanel\" class=\"p3d-ai-panel hidden\" role=\"dialog\" aria-label=\"AI Thiết kế 3D\">\n            <div class=\"p3d-ai-head\">\n              <strong>AI Thiết kế 3D</strong>\n              <button id=\"p3dAiClose\" type=\"button\" aria-label=\"Đóng\">×</button>\n            </div>\n            <div class=\"p3d-ai-chips\">\n              <button type=\"button\" data-ai-prompt=\"Hãy nhìn kỹ ảnh màn hình 3D hiện tại của tôi, kiểm tra xem tôi đang làm gì và có bị lỗi gì không (vật lơ lửng, đâm xuyên, xoay ngược, lệch vị trí), rồi sửa lại cho chuẩn đẹp\">Soi lỗi màn hình</button>\n              <button type=\"button\" data-ai-prompt=\"Thiết kế phòng khách hiện đại sang trọng với sofa, bàn trà, thảm, kệ TV, đèn đứng và cây xanh\">Phòng khách</button>\n              <button type=\"button\" data-ai-prompt=\"Thiết kế phòng ngủ ấm cúng tông pastel gồm giường, tủ quần áo, bàn làm việc, đèn và cây xanh\">Phòng ngủ</button>\n              <button type=\"button\" data-ai-prompt=\"Thiết kế góc làm việc tối giản có bàn làm việc, ghế, kệ và đèn neon\">Góc làm việc</button>\n              <button type=\"button\" data-ai-prompt=\"Hãy sắp xếp lại và trang trí thêm cho căn phòng hiện tại đẹp mắt và cân đối hơn\">Làm đẹp thêm</button>\n            </div>\n            <textarea id=\"p3dAiInput\" rows=\"2\" placeholder=\"Nhập yêu cầu (vd: Tạo phòng ngủ tông xanh có giường, tủ, cây)...\"></textarea>\n            <div class=\"p3d-ai-foot\">\n              <span id=\"p3dAiStatus\" class=\"p3d-ai-status\">Dùng Gemini 3.5 Flash</span>\n              <div style=\"display:flex;gap:5px;align-items:center;\">\n                <button id=\"p3dAiPermBtn\" class=\"p3d-ai-perm-btn\" type=\"button\" title=\"Cấp quyền / Nhập Key Google &amp; AI bên ngoài\">Key / AI</button>\n                <button id=\"p3dAiSend\" class=\"p3d-ai-send\" type=\"button\">Thực hiện</button>\n              </div>\n            </div>\n          </div>\n        </div>\n\n        <!-- Cột phải: Bảng thuộc tính (Inspector) -->\n        <aside class=\"p3d-inspector\" id=\"p3dInspector\">\n          <div id=\"p3dNoSel\" class=\"p3d-nosel\">\n            <strong>Chưa chọn khối nào</strong>\n            <p>Nhấn vào khối 3D ở thư viện bên trái để thêm vào phòng, hoặc chạm vào một vật thể trong cảnh để chỉnh sửa vị trí, xoay, kích thước, màu sắc và chất liệu.</p>\n            <div class=\"p3d-env-box\">\n              <h4>Môi trường &amp; Thế giới</h4>\n              <label class=\"p3d-field-row\">\n                <span>Màu sàn</span>\n                <input id=\"p3dFloorColor\" type=\"color\" value=\"#e8ecf2\">\n              </label>\n              <label class=\"p3d-field-row\">\n                <span>Hiện lưới</span>\n                <input id=\"p3dShowGrid\" type=\"checkbox\" checked>\n              </label>\n              <label class=\"p3d-field-row\">\n                <span>Thành phố vô tận</span>\n                <input id=\"p3dStreamChunks\" type=\"checkbox\" checked>\n              </label>\n              <div id=\"p3dWorldStats\" style=\"font-size:11px;opacity:0.75;margin-top:4px;\">Đang tải khu vực…</div>\n            </div>\n          </div>\n\n          <div id=\"p3dSelPanel\" class=\"p3d-sel-panel hidden\">\n            <div class=\"p3d-sel-head\">\n              <strong id=\"p3dSelName\">Khối hộp</strong>\n              <div class=\"p3d-sel-quick\">\n                <button id=\"p3dDupBtn\" type=\"button\" title=\"Nhân bản (Ctrl+D)\">⧉</button>\n                <button id=\"p3dLockBtn\" type=\"button\" title=\"Khóa / Mở khóa\">Khóa</button>\n                <button id=\"p3dDelBtn\" type=\"button\" class=\"danger\" title=\"Xóa khối (Del)\">Xóa</button>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Vị trí (m)</label>\n              <div class=\"p3d-vec3\">\n                <label><span>X</span><input id=\"p3dPosX\" type=\"number\" step=\"0.1\"></label>\n                <label><span>Y</span><input id=\"p3dPosY\" type=\"number\" step=\"0.1\"></label>\n                <label><span>Z</span><input id=\"p3dPosZ\" type=\"number\" step=\"0.1\"></label>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Xoay (°)</label>\n              <div class=\"p3d-rot-axes\">\n                <div class=\"p3d-range-row p3d-rot-row\">\n                  <span class=\"p3d-rot-badge is-x\" title=\"Xoay trục X (Đỏ)\">X</span>\n                  <input id=\"p3dRotXRange\" class=\"p3d-rot-slider is-x\" type=\"range\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                  <input id=\"p3dRotXNum\" type=\"number\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                </div>\n                <div class=\"p3d-range-row p3d-rot-row\">\n                  <span class=\"p3d-rot-badge is-y\" title=\"Xoay trục Y (Xanh lá)\">Y</span>\n                  <input id=\"p3dRotYRange\" class=\"p3d-rot-slider is-y\" type=\"range\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                  <input id=\"p3dRotYNum\" type=\"number\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                </div>\n                <div class=\"p3d-range-row p3d-rot-row\">\n                  <span class=\"p3d-rot-badge is-z\" title=\"Xoay trục Z (Xanh dương)\">Z</span>\n                  <input id=\"p3dRotZRange\" class=\"p3d-rot-slider is-z\" type=\"range\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                  <input id=\"p3dRotZNum\" type=\"number\" min=\"0\" max=\"360\" step=\"1\" value=\"0\">\n                </div>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Kích thước / Tỉ lệ</label>\n              <div class=\"p3d-vec3\">\n                <label><span>Rộng</span><input id=\"p3dSclX\" type=\"number\" step=\"0.1\" min=\"0.1\" max=\"20\"></label>\n                <label><span>Cao</span><input id=\"p3dSclY\" type=\"number\" step=\"0.1\" min=\"0.1\" max=\"20\"></label>\n                <label><span>Sâu</span><input id=\"p3dSclZ\" type=\"number\" step=\"0.1\" min=\"0.1\" max=\"20\"></label>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Màu sắc</label>\n              <div class=\"p3d-color-row\">\n                <input id=\"p3dColorPicker\" type=\"color\" value=\"#10a37f\">\n                <div class=\"p3d-swatches\" id=\"p3dSwatches\">\n                  <button type=\"button\" data-col=\"#f5f5f5\" style=\"background:#f5f5f5\" aria-label=\"Trắng\"></button>\n                  <button type=\"button\" data-col=\"#d4a373\" style=\"background:#d4a373\" aria-label=\"Gỗ sáng\"></button>\n                  <button type=\"button\" data-col=\"#8d5524\" style=\"background:#8d5524\" aria-label=\"Gỗ đậm\"></button>\n                  <button type=\"button\" data-col=\"#64748b\" style=\"background:#64748b\" aria-label=\"Xám đá\"></button>\n                  <button type=\"button\" data-col=\"#10a37f\" style=\"background:#10a37f\" aria-label=\"Xanh ngọc\"></button>\n                  <button type=\"button\" data-col=\"#3b82f6\" style=\"background:#3b82f6\" aria-label=\"Xanh dương\"></button>\n                  <button type=\"button\" data-col=\"#ef4444\" style=\"background:#ef4444\" aria-label=\"Đỏ\"></button>\n                  <button type=\"button\" data-col=\"#f59e0b\" style=\"background:#f59e0b\" aria-label=\"Vàng\"></button>\n                </div>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Chất liệu</label>\n              <div class=\"p3d-mat-grid\" id=\"p3dMatGrid\">\n                <button type=\"button\" class=\"p3d-mat-btn is-on\" data-mat=\"matte\">Nhám</button>\n                <button type=\"button\" class=\"p3d-mat-btn\" data-mat=\"gloss\">Bóng</button>\n                <button type=\"button\" class=\"p3d-mat-btn\" data-mat=\"metal\">Kim loại</button>\n                <button type=\"button\" class=\"p3d-mat-btn\" data-mat=\"glass\">Kính</button>\n                <button type=\"button\" class=\"p3d-mat-btn\" data-mat=\"neon\">Phát sáng</button>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Vật lý &amp; Va chạm</label>\n              <label class=\"p3d-field-row\"><span>Trọng lực (Tự rơi)</span><input id=\"p3dOptPhysics\" type=\"checkbox\"></label>\n              <label class=\"p3d-field-row\"><span>Va chạm (Collision)</span><input id=\"p3dOptCollision\" type=\"checkbox\" checked></label>\n            </div>\n\n            <div class=\"p3d-group hidden\" id=\"p3dSeatConfig\">\n              <label class=\"p3d-group-title\">Tùy chỉnh chỗ ngồi</label>\n              <div class=\"p3d-vec3\">\n                <label><span>Hướng(°)</span><input id=\"p3dSeatYaw\" type=\"number\" step=\"15\" value=\"0\"></label>\n                <label><span>Cao(m)</span><input id=\"p3dSeatOffY\" type=\"number\" step=\"0.05\" value=\"0\"></label>\n              </div>\n            </div>\n\n            <div class=\"p3d-group\">\n              <label class=\"p3d-group-title\">Gắn vào khối khác</label>\n              <div id=\"p3dAttachStatus\" style=\"font-size:11px;opacity:0.8;margin-bottom:5px;\">Chưa gắn vào khối nào</div>\n              <div style=\"display:flex;gap:5px;flex-wrap:wrap;align-items:center;\">\n                <select id=\"p3dAttachFace\" style=\"flex:1;min-width:80px;height:28px;border-radius:7px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:11px;padding:0 5px;\"><option value=\"top\">Mặt trên</option><option value=\"bottom\">Mặt dưới</option><option value=\"front\">Mặt trước</option><option value=\"back\">Mặt sau</option><option value=\"left\">Mặt trái</option><option value=\"right\">Mặt phải</option><option value=\"custom\">Giữ vị trí</option></select>\n                <button id=\"p3dAttachPickBtn\" type=\"button\" class=\"p3d-chip-btn\" style=\"height:28px;font-size:11px;\">Chọn khối cha</button>\n                <button id=\"p3dDetachBtn\" type=\"button\" class=\"p3d-chip-btn hidden\" style=\"height:28px;font-size:11px;color:#ef4444;\">Tháo</button>\n              </div>\n            </div>\n          </div>\n        </aside>\n      </div>\n    </section>\n  </div>";

  function injectPlanner3DLayoutFix() {
    if (document.getElementById("p3dLayoutFixStyles")) return;
    const st = document.createElement("style");
    st.id = "p3dLayoutFixStyles";
    st.textContent = `
      #planner3dModal .p3d-topbar {
        flex-wrap: nowrap !important;
        padding: 6px 10px !important;
        gap: 6px !important;
        min-height: 40px !important;
        align-items: center !important;
      }
      #planner3dModal .p3d-brand { flex-shrink: 0; gap: 6px !important; }
      #planner3dModal .p3d-brand h2 { white-space: nowrap; font-size: 13.5px !important; }
      #planner3dModal .p3d-brand p { display: none !important; }
      #planner3dModal .p3d-mode-switch { flex-shrink: 0; }
      #planner3dModal .p3d-top-actions {
        flex-wrap: nowrap !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        scrollbar-width: none !important;
        -webkit-overflow-scrolling: touch;
        flex: 1 1 auto !important;
        min-width: 0 !important;
        justify-content: flex-end !important;
        gap: 5px !important;
      }
      #planner3dModal .p3d-top-actions::-webkit-scrollbar { display: none; }
      #planner3dModal .p3d-top-actions > * { flex-shrink: 0 !important; }
      #planner3dModal .p3d-icon-btn,
      #planner3dModal .p3d-chip-btn {
        height: 28px !important;
        padding: 0 8px !important;
        font-size: 11px !important;
        white-space: nowrap !important;
      }
      #planner3dModal .p3d-icon-btn { width: 28px !important; padding: 0 !important; }
    `;
    document.head.appendChild(st);
  }

  function ensurePlanner3DModal() {
    injectPlanner3DLayoutFix();
    let modal = document.getElementById("planner3dModal");
    if (modal) return modal;
    const host = document.body || document.documentElement;
    if (!host) return null;
    const wrap = document.createElement("div");
    wrap.innerHTML = P3D_MODAL_HTML;
    modal = wrap.firstElementChild;
    if (modal) host.appendChild(modal);
    return modal;
  }

  // Shadow local helpers so extracted code works identically inside IIFE
  const $ = _$;
  const $$ = _$$;
  const showToast = _showToast;
  const openModal = _openModal;
  const closeModal = _closeModal;

const P3D_STORAGE_KEY = "rika_planner3d_v3";

const P3D_CATALOG = {
  shapes: [
    { type: "box",         name: "Khối hộp",     ico: "", color: "#10a37f", mat: "matte" },
    { type: "grass_block", name: "Khối cỏ",      ico: "", color: "#22c55e", mat: "matte" },
    { type: "brick_block", name: "Khối gạch",    ico: "", color: "#b91c1c", mat: "matte" },
    { type: "iron_block",  name: "Khối sắt",     ico: "", color: "#94a3b8", mat: "metal" },
    { type: "wood_block",  name: "Khối gỗ",      ico: "", color: "#a16207", mat: "matte" },
    { type: "glass_block", name: "Khối kính",    ico: "", color: "#93c5fd", mat: "glass" },
    { type: "cylinder",    name: "Hình trụ",     ico: "", color: "#3b82f6", mat: "matte" },
    { type: "sphere",      name: "Hình cầu",     ico: "", color: "#f59e0b", mat: "gloss" },
    { type: "cone",        name: "Hình nón",     ico: "", color: "#ef4444", mat: "matte" },
    { type: "pyramid",     name: "Kim tự tháp",  ico: "", color: "#eab308", mat: "matte" },
    { type: "arch",            name: "Cổng vòm",      ico: "", color: "#e2e8f0", mat: "matte" },
    { type: "invisible_block", name: "Block vô hình", ico: "", color: "#38bdf8", mat: "glass" }
  ],
  arch: [
    { type: "wall",     name: "Tường",        ico: "", color: "#e5e7eb", mat: "matte" },
    { type: "door",     name: "Cửa đi",       ico: "", color: "#8d5524", mat: "matte" },
    { type: "window",   name: "Cửa sổ",       ico: "", color: "#93c5fd", mat: "glass" },
    { type: "floor",    name: "Tấm sàn",      ico: "", color: "#d4a373", mat: "matte" },
    { type: "road",     name: "Mặt đường",    ico: "", color: "#334155", mat: "matte" },
    { type: "sidewalk", name: "Vỉa hè",       ico: "", color: "#cbd5e1", mat: "matte" },
    { type: "roof",     name: "Mái nhà",      ico: "", color: "#dc2626", mat: "matte" },
    { type: "stairs",      name: "Cầu thang",      ico: "", color: "#cbd5e1", mat: "matte" },
    { type: "pillar",      name: "Cột trụ",        ico: "", color: "#f1f5f9", mat: "matte" },
    { type: "balcony",     name: "Ban công",       ico: "", color: "#e2e8f0", mat: "matte" },
    { type: "shop_awning", name: "Mái hiên shop",  ico: "", color: "#ef4444", mat: "matte" },
    { type: "crosswalk",   name: "Vạch qua đường", ico: "", color: "#f8fafc", mat: "matte" },
    { type: "side_road",   name: "Đường nhánh",    ico: "", color: "#475569", mat: "matte" },
    { type: "roundabout",  name: "Vòng xoay",      ico: "", color: "#334155", mat: "matte" },
    { type: "fountain",    name: "Đài phun nước",  ico: "", color: "#94a3b8", mat: "gloss" }
  ],
  furniture: [
    { type: "sofa",     name: "Ghế Sofa",     ico: "", color: "#3b82f6", mat: "matte" },
    { type: "table",    name: "Bàn trà",      ico: "", color: "#b07d4f", mat: "matte" },
    { type: "desk",     name: "Bàn làm việc", color: "#d4a373", mat: "matte" },
    { type: "chair",    name: "Ghế ngồi",     ico: "", color: "#64748b", mat: "matte" },
    { type: "bed",      name: "Giường ngủ",   ico: "", color: "#f8fafc", mat: "matte" },
    { type: "wardrobe", name: "Tủ quần áo",   ico: "", color: "#8d5524", mat: "matte" },
    { type: "tvstand",  name: "Kệ TV",        ico: "", color: "#334155", mat: "gloss" },
    { type: "fridge",   name: "Tủ lạnh",      ico: "", color: "#e2e8f0", mat: "gloss" },
    { type: "shelf",    name: "Kệ trang trí", ico: "", color: "#a16207", mat: "matte" },
    { type: "toilet",   name: "Bồn cầu",      ico: "", color: "#f8fafc", mat: "gloss" }
  ],
  decor: [
    { type: "lamp",       name: "Đèn đứng",  ico: "", color: "#fde047", mat: "neon"  },
    { type: "plant",      name: "Cây xanh",  ico: "", color: "#22c55e", mat: "matte" },
    { type: "flower_bed", name: "Bồn hoa",   ico: "", color: "#ec4899", mat: "matte" },
    { type: "rug",        name: "Thảm trải", ico: "", color: "#f43f5e", mat: "matte" },
    { type: "kitchen",    name: "Quầy bếp",  ico: "", color: "#e2e8f0", mat: "gloss" },
    { type: "fence",      name: "Hàng rào",  ico: "", color: "#b07d4f", mat: "matte" }
  ],
  objects: [
    { type: "car",        name: "Ô tô",          ico: "", color: "#ef4444", mat: "gloss" },
    { type: "motorbike",  name: "Xe máy",        ico: "", color: "#2563eb", mat: "gloss" },
    { type: "airplane",   name: "Máy bay",       ico: "", color: "#f8fafc", mat: "gloss" },
    { type: "truck",      name: "Xe tải",        ico: "", color: "#f59e0b", mat: "matte" },
    { type: "helicopter", name: "Trực thăng",    ico: "", color: "#10b981", mat: "gloss" },
    { type: "boat",       name: "Thuyền",        ico: "", color: "#0284c7", mat: "gloss" },
    { type: "bench",      name: "Ghế công viên", ico: "", color: "#92400e", mat: "matte" },
    { type: "streetlamp", name: "Đèn đường",     ico: "", color: "#1e293b", mat: "metal" },
    { type: "pine_tree",  name: "Cây thông",     ico: "", color: "#15803d", mat: "matte" },
    { type: "crate",      name: "Thùng gỗ",      ico: "", color: "#b45309", mat: "matte" },
    { type: "barrier",    name: "Rào chắn",      ico: "", color: "#f97316", mat: "matte" },
    { type: "sit_block",           name: "Block ghế ngồi",   ico: "", color: "#3b82f6", mat: "matte" },
    { type: "interior_seat_block", name: "Block ngồi trong", ico: "", color: "#8b5cf6", mat: "glass" },
    { type: "signpost",            name: "Biển báo",         ico: "", color: "#eab308", mat: "metal" },
    { type: "traffic_light",       name: "Đèn giao thông",   ico: "", color: "#1e293b", mat: "metal" },
    { type: "utility_pole",        name: "Cột điện",         ico: "", color: "#475569", mat: "metal" },
    { type: "bus_stop",            name: "Trạm xe buýt",     ico: "", color: "#0284c7", mat: "metal" }
  ],
  interactive: [
    { type: "button",           name: "Nút bấm",        ico: "", color: "#ef4444", mat: "gloss" },
    { type: "lever",            name: "Cần gạt",        ico: "", color: "#22c55e", mat: "metal" },
    { type: "chest",            name: "Rương kho báu",  ico: "", color: "#b45309", mat: "matte" },
    { type: "teleport_pad",     name: "Bệ dịch chuyển",ico: "", color: "#a855f7", mat: "neon"  },
    { type: "bounce_pad",       name: "Bệ nhún",        ico: "", color: "#22d3ee", mat: "gloss" },
    { type: "vending",          name: "Máy bán nước",   ico: "", color: "#dc2626", mat: "gloss" },
    { type: "lantern",          name: "Đèn lồng",       ico: "", color: "#fde047", mat: "neon"  },
    { type: "checkpoint",       name: "Cột cờ lưu điểm",ico: "", color: "#10b981", mat: "matte" },
    { type: "breakable_crate",  name: "Thùng gỗ vỡ",    ico: "", color: "#a16207", mat: "matte" },
    { type: "target_dummy",     name: "Bia bắn",        ico: "", color: "#ef4444", mat: "matte" }
  ]
};

let p3d = null;
let p3dActiveCat = "shapes";
let p3dBindingsDone = false;

function p3dFindCatalogItem(type) {
  for (const cat of Object.keys(P3D_CATALOG)) {
    const found = P3D_CATALOG[cat].find((it) => it.type === type);
    if (found) return found;
  }
  return { type, name: "Khối 3D", color: "#10a37f", mat: "matte" };
}


// ===== Helper nội bộ (chạy độc lập, không cần Script.js của app chính) =====
function p3dEsc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function p3dSyncTabPill(tabsEl, activeBtn) {
  if (typeof global.syncSlidingTabPill === "function") return global.syncSlidingTabPill(tabsEl, activeBtn);
  if (!tabsEl || !activeBtn) return;
  const box = tabsEl.getBoundingClientRect();
  const r = activeBtn.getBoundingClientRect();
  let pill = tabsEl.querySelector(".p3d-tab-pill");
  if (!pill) { pill = document.createElement("span"); pill.className = "p3d-tab-pill"; tabsEl.appendChild(pill); }
  pill.style.width = r.width + "px";
  pill.style.transform = `translateX(${r.left - box.left}px)`;
}
function p3dAnimateTab(grid, dir) {
  if (typeof global.animateTabContent === "function") return global.animateTabContent(grid, dir);
  if (!grid || typeof grid.animate !== "function") return;
  grid.animate(
    [{ opacity: 0, transform: `translateX(${dir > 0 ? 16 : -16}px)` }, { opacity: 1, transform: "none" }],
    { duration: 170, easing: "cubic-bezier(.2,.8,.3,1)" }
  );
}

const P3D_FLAT_TYPES = new Set(["floor", "road", "sidewalk", "rug", "crosswalk"]);
const P3D_NO_COLLIDE_TYPES = new Set(["floor", "road", "sidewalk", "rug", "crosswalk", "door", "window", "arch", "sit_block", "interior_seat_block"]);
const P3D_SEAT_TYPES = new Set(["chair", "sofa", "bench", "sit_block", "interior_seat_block"]);
const P3D_VEHICLE_TYPES = new Set(["car", "motorbike", "truck", "airplane", "helicopter", "boat"]);
let p3dNextId = 1;
function p3dGenId() { return "blk_" + (p3dNextId++); }
const p3dMatPool = new Map();
function p3dGetSharedMat(THREE, colorHex, matType) {
  const k = (colorHex || "#10a37f") + "|" + (matType || "matte");
  let m = p3dMatPool.get(k);
  if (!m) {
    m = p3dCreateMaterial(THREE, colorHex, matType);
    m.userData = m.userData || {};
    m.userData._p3dShared = true;
    p3dMatPool.set(k, m);
  }
  return m;
}
const p3dGeoPool = new Map();
function p3dGetGeo(key, factory) {
  let g = p3dGeoPool.get(key);
  if (!g) {
    g = factory();
    g.userData = g.userData || {};
    g.userData._p3dShared = true;
    p3dGeoPool.set(key, g);
  }
  return g;
}

function p3dGetWorldBox(obj) {
  if (!p3d || !obj) return null;
  obj.updateMatrixWorld(true);
  return new p3d.THREE.Box3().setFromObject(obj);
}

function p3dClampToGround(obj) {
  if (!p3d || !obj) return;
  const box = p3dGetWorldBox(obj);
  if (box && !box.isEmpty() && box.min.y < 0) {
    obj.position.y += -box.min.y;
    obj.updateMatrixWorld(true);
  }
}

function p3dHasHorizontalOverlap(obj) {
  if (!p3d || !obj) return false;
  const t = obj.userData?.type;
  if (P3D_NO_COLLIDE_TYPES.has(t)) return false;
  const myBox = p3dGetWorldBox(obj);
  if (!myBox || myBox.isEmpty()) return false;
  const eps = 0.04;
  for (const other of p3d.items) {
    if (!other || other === obj || !other.visible) continue;
    const ot = other.userData?.type;
    if (P3D_NO_COLLIDE_TYPES.has(ot)) continue;
    const ob = p3dGetWorldBox(other);
    if (!ob || ob.isEmpty()) continue;
    const overlapY = myBox.min.y < ob.max.y - eps && myBox.max.y > ob.min.y + eps;
    if (!overlapY) continue;
    const overlapX = myBox.min.x < ob.max.x - eps && myBox.max.x > ob.min.x + eps;
    const overlapZ = myBox.min.z < ob.max.z - eps && myBox.max.z > ob.min.z + eps;
    if (overlapX && overlapZ) return true;
  }
  return false;
}

// ===== PBR texture pool (sinh bằng canvas, cache theo loại) =====
const p3dTexPool = (global.__RIKA_P3D_TEXPOOL__ = global.__RIKA_P3D_TEXPOOL__ || new Map());
function p3dNoiseFill(ctx, size, base, amp, count) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i++) {
    const v = 128 + (Math.random() * 2 - 1) * amp;
    ctx.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},0.18)`;
    const r = 1 + Math.random() * 3;
    ctx.fillRect(Math.random() * size, Math.random() * size, r, r);
  }
}
function p3dDrawPattern(ctx, size, kind) {
  const S = size;
  if (kind === "wood") {
    p3dNoiseFill(ctx, S, "#e6e0d8", 26, 900);
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * S;
      ctx.strokeStyle = `rgba(120,90,55,${0.06 + Math.random() * 0.16})`;
      ctx.lineWidth = 0.6 + Math.random() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (Math.random() * 18 - 9), S * 0.33, x + (Math.random() * 18 - 9), S * 0.66, x, S);
      ctx.stroke();
    }
  } else if (kind === "stone") {
    p3dNoiseFill(ctx, S, "#dedbd4", 30, 1600);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 4 + Math.random() * 16;
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 90},${Math.random() > 0.5 ? 255 : 90},${Math.random() > 0.5 ? 255 : 90},0.05)`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  } else if (kind === "concrete") {
    p3dNoiseFill(ctx, S, "#e2e2e0", 16, 2400);
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(110,110,110,${0.08 + Math.random() * 0.1})`;
      ctx.lineWidth = 0.5 + Math.random();
      ctx.beginPath();
      let x = Math.random() * S, y = Math.random() * S;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += Math.random() * 40 - 20; y += Math.random() * 40 - 20; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else if (kind === "brick") {
    p3dNoiseFill(ctx, S, "#d8d4cd", 22, 600);
    const rows = 8, bh = S / rows, bw = S / 4;
    ctx.strokeStyle = "rgba(245,245,240,0.92)";
    ctx.lineWidth = Math.max(2, S / 90);
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * bh); ctx.lineTo(S, r * bh); ctx.stroke(); }
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw * 0.5;
      for (let c = 0; c <= 4; c++) {
        const x = c * bw + off;
        ctx.beginPath(); ctx.moveTo(x, r * bh); ctx.lineTo(x, (r + 1) * bh); ctx.stroke();
      }
    }
  } else if (kind === "asphalt") {
    p3dNoiseFill(ctx, S, "#d6d6d6", 30, 5000);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? 235 : 60},${Math.random() > 0.5 ? 235 : 60},${Math.random() > 0.5 ? 235 : 60},0.22)`;
      ctx.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5);
    }
  } else if (kind === "grass") {
    p3dNoiseFill(ctx, S, "#e6efe0", 24, 900);
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * S, y = Math.random() * S, h = 4 + Math.random() * 8;
      ctx.strokeStyle = `rgba(${Math.random() > 0.5 ? 255 : 100},${160 + Math.random() * 80 | 0},${80 + Math.random() * 60 | 0},0.22)`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.random() * 3 - 1.5, y - h); ctx.stroke();
    }
  } else if (kind === "dirt") {
    p3dNoiseFill(ctx, S, "#e0d6ca", 30, 2200);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 1 + Math.random() * 4;
      ctx.fillStyle = `rgba(90,70,50,${0.05 + Math.random() * 0.12})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  } else if (kind === "fabric") {
    p3dNoiseFill(ctx, S, "#e6e2dc", 12, 800);
    ctx.strokeStyle = "rgba(120,110,100,0.14)";
    ctx.lineWidth = 1;
    for (let i = 0; i < S; i += 5) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    }
  } else if (kind === "plastic") {
    p3dNoiseFill(ctx, S, "#ececec", 6, 400);
  } else if (kind === "paint") {
    p3dNoiseFill(ctx, S, "#e8e8e8", 10, 600);
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.06})`;
      ctx.lineWidth = 2 + Math.random() * 5;
      const y = Math.random() * S;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y + Math.random() * 6 - 3); ctx.stroke();
    }
  } else if (kind === "metal") {
    p3dNoiseFill(ctx, S, "#e0e0e0", 10, 700);
    for (let i = 0; i < 320; i++) {
      const y = Math.random() * S;
      ctx.strokeStyle = `rgba(${Math.random() > 0.5 ? 255 : 110},${Math.random() > 0.5 ? 255 : 110},${Math.random() > 0.5 ? 255 : 110},0.07)`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y + Math.random() * 2 - 1); ctx.stroke();
    }
  } else {
    p3dNoiseFill(ctx, S, "#e6e6e6", 12, 400);
  }
}
function p3dGetPatternTex(THREE, kind) {
  if (p3dTexPool.has(kind)) return p3dTexPool.get(kind);
  const size = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  p3dDrawPattern(ctx, size, kind);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
  p3dTexPool.set(kind, tex);
  return tex;
}
const P3D_PBR_KINDS = {
  wood: { kind: "wood", rough: 0.62, metal: 0.02 },
  stone: { kind: "stone", rough: 0.88, metal: 0.0 },
  concrete: { kind: "concrete", rough: 0.9, metal: 0.0 },
  brick: { kind: "brick", rough: 0.86, metal: 0.0 },
  asphalt: { kind: "asphalt", rough: 0.94, metal: 0.0 },
  grass: { kind: "grass", rough: 0.95, metal: 0.0 },
  dirt: { kind: "dirt", rough: 0.96, metal: 0.0 },
  fabric: { kind: "fabric", rough: 0.92, metal: 0.0 },
  plastic: { kind: "plastic", rough: 0.34, metal: 0.02 },
  paint: { kind: "paint", rough: 0.45, metal: 0.03 },
  metal: { kind: "metal", rough: 0.26, metal: 0.88 }
};
function p3dGetGfxLevel() {
  try {
    const lv = global.RikaGraphics && global.RikaGraphics.getLevel ? global.RikaGraphics.getLevel() : "medium";
    return lv || "medium";
  } catch (e) { return "medium"; }
}
function p3dCreateMaterial(THREE, colorHex, matType) {
  const col = new THREE.Color(colorHex || "#10a37f");
  const kind = String(matType || "matte").trim().toLowerCase();
  const gfxLevel = p3dGetGfxLevel();
  if (kind === "gloss") {
    return new THREE.MeshStandardMaterial({ color: col, roughness: 0.16, metalness: 0.08 });
  }
  if (kind === "glass") {
    return new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35
    });
  }
  if (kind === "neon") {
    const k = gfxLevel === "low" ? 0.65 : gfxLevel === "high" ? 1.15 : 0.85;
    const m = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: k,
      roughness: 0.3
    });
    m.userData.matKind = "neon";
    return m;
  }
  const pbr = P3D_PBR_KINDS[kind];
  if (pbr) {
    const useTex = gfxLevel !== "low";
    const m = new THREE.MeshStandardMaterial({
      color: col,
      roughness: pbr.rough,
      metalness: pbr.metal,
      map: useTex ? p3dGetPatternTex(THREE, pbr.kind) : null,
      bumpMap: useTex ? p3dGetPatternTex(THREE, pbr.kind) : null,
      bumpScale: 0.04
    });
    if (pbr.kind === "metal") m.envMapIntensity = 1.3;
    m.userData.matKind = pbr.kind;
    return m;
  }
  return new THREE.MeshStandardMaterial({ color: col, roughness: 0.78, metalness: 0.04 });
}

function p3dApplyMaterialProps(group, colorHex, matType) {
  if (!p3d || !group) return;
  const THREE = p3d.THREE;
  group.userData.color = colorHex;
  group.userData.matType = matType;
  const mainMat = p3dCreateMaterial(THREE, colorHex, matType);

  group.traverse((child) => {
    if (!child.isMesh) return;
    if (child.userData.fixedMat) return;
    if (child.material && child.material.dispose && !child.material.userData?._p3dShared) child.material.dispose();
    child.material = mainMat;
  });
}


const P3D_STUD_TYPES = new Set(["box", "grass_block", "brick_block", "iron_block", "wood_block", "breakable_crate"]);

function p3dCreateGroundTexture(THREE) {
  const size = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#7fc95a";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#78c253";
  ctx.fillRect(0, 0, size / 2, size / 2);
  ctx.fillRect(size / 2, size / 2, size / 2, size / 2);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function p3dCreateSkyDome(THREE) {
  const geo = new THREE.SphereGeometry(1200, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3fa9ff) },
      bottomColor: { value: new THREE.Color(0xdff2ff) },
      sunColor: { value: new THREE.Color(0xfff4c2) },
      sunDir: { value: new THREE.Vector3(0.4, 0.75, 0.35).normalize() },
      nightMix: { value: 0 }
    },
    vertexShader: "varying vec3 vWorld;\nvoid main(){ vWorld = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunColor; uniform vec3 sunDir; uniform float nightMix;\n" +
      "varying vec3 vWorld;\n" +
      "void main(){\n" +
      "  float h = clamp(vWorld.y * 0.5 + 0.5, 0.0, 1.0);\n" +
      "  vec3 col = mix(bottomColor, topColor, pow(h, 0.85));\n" +
      "  float sun = pow(max(dot(normalize(vWorld), normalize(sunDir)), 0.0), 220.0);\n" +
      "  float glow = pow(max(dot(normalize(vWorld), normalize(sunDir)), 0.0), 8.0);\n" +
      "  col += sunColor * (sun * 1.6 + glow * 0.22);\n" +
      "  vec3 night = mix(vec3(0.045,0.06,0.14), vec3(0.10,0.13,0.28), h);\n" +
      "  col = mix(col, night, clamp(nightMix,0.0,1.0));\n" +
      "  gl_FragColor = vec4(col, 1.0);\n" +
      "}"
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  sky.userData.update = (hour) => {
    const h = ((hour % 24) + 24) % 24;
    const day = Math.max(0, Math.min(1, Math.sin(((h - 6) / 12) * Math.PI)));
    const night = 1 - Math.max(0.06, Math.min(1, day * 1.35 + 0.06));
    const dusk = Math.max(0, 1 - Math.abs(h - 18) / 2.4) + Math.max(0, 1 - Math.abs(h - 6) / 2.4);
    mat.uniforms.nightMix.value = night * 0.92;
    mat.uniforms.topColor.value.setHex(dusk > 0.35 ? 0x5b7fd4 : 0x3fa9ff);
    mat.uniforms.bottomColor.value.setHex(dusk > 0.35 ? 0xffb47a : 0xdff2ff);
    const ang = ((h - 6) / 12) * Math.PI;
    mat.uniforms.sunDir.value.set(Math.cos(ang) * 0.75, Math.sin(ang), 0.42).normalize();
  };
  return sky;
}

function p3dAddStuds(THREE, group, colorHex, type) {
  let box;
  try { box = new THREE.Box3().setFromObject(group); } catch { return; }
  if (!isFinite(box.max.y) || !isFinite(box.min.y)) return;
  const w = box.max.x - box.min.x;
  const d = box.max.z - box.min.z;
  if (w < 0.2 || d < 0.2) return;
  const step = 0.31;
  const cols = Math.max(1, Math.min(8, Math.round(w / step)));
  const rows = Math.max(1, Math.min(8, Math.round(d / step)));
  if (cols * rows > 42) return;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex), roughness: 0.68, metalness: 0.03 });
  const geo = new THREE.CylinderGeometry(0.078, 0.086, 0.05, 10);
  const cx = (box.max.x + box.min.x) / 2;
  const cz = (box.max.z + box.min.z) / 2;
  const top = box.max.y + 0.02;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const s = new THREE.Mesh(geo, mat);
      s.position.set(cx + (i - (cols - 1) / 2) * (w / cols), top, cz + (j - (rows - 1) / 2) * (d / rows));
      s.castShadow = false;
      s.receiveShadow = true;
      group.add(s);
    }
  }
}

function p3dBuildMesh(THREE, type, colorHex, matType) {
  if (!colorHex) colorHex = (p3dFindCatalogItem(type) || {}).color || "#10a37f";
  const group = new THREE.Group();
  const mainMat = p3dCreateMaterial(THREE, colorHex, matType);

  const isFlat = P3D_FLAT_TYPES.has(type);
  const addPart = (geo, x, y, z, mat = mainMat, fixedMat = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = !isFlat;
    m.receiveShadow = true;
    if (fixedMat) m.userData.fixedMat = true;
    group.add(m);
    return m;
  };

  switch (type) {
    case "box":
      addPart(new THREE.BoxGeometry(1, 1, 1), 0, 0.5, 0);
      break;
    case "cylinder":
      addPart(new THREE.CylinderGeometry(0.5, 0.5, 1, 28), 0, 0.5, 0);
      break;
    case "sphere":
      addPart(new THREE.SphereGeometry(0.5, 28, 20), 0, 0.5, 0);
      break;
    case "cone":
      addPart(new THREE.ConeGeometry(0.55, 1.1, 28), 0, 0.55, 0);
      break;
    case "pyramid":
      addPart(new THREE.ConeGeometry(0.65, 1, 4), 0, 0.5, 0);
      break;
    case "arch": {
      addPart(new THREE.BoxGeometry(0.35, 1.8, 0.4), -0.65, 0.9, 0);
      addPart(new THREE.BoxGeometry(0.35, 1.8, 0.4), 0.65, 0.9, 0);
      addPart(new THREE.BoxGeometry(1.65, 0.35, 0.4), 0, 1.95, 0);
      break;
    }
    case "wall":
      addPart(new THREE.BoxGeometry(3, 2.6, 0.2), 0, 1.3, 0);
      break;
    case "floor":
      addPart(new THREE.BoxGeometry(3, 0.08, 3), 0, 0.04, 0);
      break;
    case "pillar":
      addPart(new THREE.BoxGeometry(0.45, 0.14, 0.45), 0, 0.07, 0);
      addPart(new THREE.CylinderGeometry(0.16, 0.18, 2.4, 20), 0, 1.3, 0);
      addPart(new THREE.BoxGeometry(0.45, 0.14, 0.45), 0, 2.55, 0);
      break;
    case "door": {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
      const knobMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
      addPart(new THREE.BoxGeometry(0.1, 2.1, 0.16), -0.5, 1.05, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(0.1, 2.1, 0.16), 0.5, 1.05, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(1.1, 0.1, 0.16), 0, 2.15, 0, frameMat, true);
      const hinge = new THREE.Group();
      hinge.name = "p3d_door_hinge";
      hinge.position.set(-0.45, 0, 0);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.05, 0.07), mainMat);
      leaf.position.set(0.45, 1.025, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), knobMat);
      knob.position.set(0.79, 1.0, 0.06);
      knob.userData.fixedMat = true;
      hinge.add(leaf, knob);
      group.add(hinge);
      break;
    }
    case "window": {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
      addPart(new THREE.BoxGeometry(1.4, 0.08, 0.14), 0, 0.04, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(1.4, 0.08, 0.14), 0, 1.24, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(0.08, 1.28, 0.14), -0.66, 0.64, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(0.08, 1.28, 0.14), 0.66, 0.64, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(0.05, 1.2, 0.12), 0, 0.64, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(1.24, 1.12, 0.04), 0, 0.64, 0);
      break;
    }
    case "stairs": {
      for (let i = 0; i < 6; i++) {
        const h = (i + 1) * 0.25;
        addPart(new THREE.BoxGeometry(1.2, h, 0.35), 0, h / 2, -0.875 + i * 0.35);
      }
      break;
    }
    case "sofa": {
      const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
      addPart(new THREE.BoxGeometry(2.1, 0.32, 0.9), 0, 0.24, 0);
      addPart(new THREE.BoxGeometry(2.1, 0.55, 0.22), 0, 0.65, -0.34);
      addPart(new THREE.BoxGeometry(0.2, 0.45, 0.9), -0.95, 0.46, 0);
      addPart(new THREE.BoxGeometry(0.2, 0.45, 0.9), 0.95, 0.46, 0);
      [[-0.92, -0.35], [0.92, -0.35], [-0.92, 0.35], [0.92, 0.35]].forEach(([lx, lz]) => {
        addPart(new THREE.CylinderGeometry(0.03, 0.025, 0.1, 10), lx, 0.05, lz, legMat, true);
      });
      break;
    }
    case "table": {
      addPart(new THREE.BoxGeometry(1.3, 0.07, 0.75), 0, 0.45, 0);
      [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]].forEach(([lx, lz]) => {
        addPart(new THREE.CylinderGeometry(0.03, 0.025, 0.42, 12), lx, 0.21, lz);
      });
      break;
    }
    case "desk": {
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
      addPart(new THREE.BoxGeometry(1.6, 0.06, 0.8), 0, 0.75, 0);
      [[-0.72, -0.34], [0.72, -0.34], [-0.72, 0.34], [0.72, 0.34]].forEach(([lx, lz]) => {
        addPart(new THREE.BoxGeometry(0.05, 0.72, 0.05), lx, 0.36, lz, metalMat, true);
      });
      break;
    }
    case "chair": {
      addPart(new THREE.BoxGeometry(0.5, 0.06, 0.5), 0, 0.45, 0);
      addPart(new THREE.BoxGeometry(0.5, 0.52, 0.06), 0, 0.72, -0.22);
      [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([lx, lz]) => {
        addPart(new THREE.CylinderGeometry(0.025, 0.02, 0.42, 10), lx, 0.21, lz);
      });
      break;
    }
    case "bed": {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 });
      const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
      addPart(new THREE.BoxGeometry(1.8, 0.22, 2.2), 0, 0.16, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(1.8, 0.85, 0.12), 0, 0.45, -1.04, frameMat, true);
      addPart(new THREE.BoxGeometry(1.68, 0.22, 2.04), 0, 0.38, 0.02);
      addPart(new THREE.BoxGeometry(0.62, 0.12, 0.38), -0.42, 0.54, -0.72, pillowMat, true);
      addPart(new THREE.BoxGeometry(0.62, 0.12, 0.38), 0.42, 0.54, -0.72, pillowMat, true);
      break;
    }
    case "wardrobe": {
      const handleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
      addPart(new THREE.BoxGeometry(1.4, 2.1, 0.6), 0, 1.05, 0);
      addPart(new THREE.BoxGeometry(0.03, 0.25, 0.03), -0.08, 1.1, 0.31, handleMat, true);
      addPart(new THREE.BoxGeometry(0.03, 0.25, 0.03), 0.08, 1.1, 0.31, handleMat, true);
      break;
    }
    case "tvstand": {
      const screenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.3 });
      addPart(new THREE.BoxGeometry(1.8, 0.42, 0.45), 0, 0.21, 0);
      addPart(new THREE.BoxGeometry(1.3, 0.76, 0.05), 0, 0.92, -0.05, screenMat, true);
      addPart(new THREE.BoxGeometry(0.22, 0.14, 0.12), 0, 0.48, -0.05, screenMat, true);
      break;
    }
    case "lamp": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
      addPart(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20), 0, 0.025, 0, poleMat, true);
      addPart(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 12), 0, 0.77, 0, poleMat, true);
      addPart(new THREE.CylinderGeometry(0.16, 0.28, 0.34, 20), 0, 1.58, 0);
      break;
    }
    case "plant": {
      const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
      addPart(new THREE.CylinderGeometry(0.22, 0.15, 0.35, 16), 0, 0.175, 0, potMat, true);
      addPart(new THREE.DodecahedronGeometry(0.32, 1), 0, 0.62, 0);
      addPart(new THREE.DodecahedronGeometry(0.22, 1), 0.16, 0.78, 0.1);
      addPart(new THREE.DodecahedronGeometry(0.2, 1), -0.15, 0.75, -0.08);
      break;
    }
    case "rug":
      addPart(new THREE.BoxGeometry(2.4, 0.025, 1.6), 0, 0.0125, 0);
      break;
    case "kitchen": {
      const topMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
      const sinkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
      addPart(new THREE.BoxGeometry(2.2, 0.85, 0.7), 0, 0.425, 0);
      addPart(new THREE.BoxGeometry(2.24, 0.06, 0.74), 0, 0.88, 0, topMat, true);
      addPart(new THREE.BoxGeometry(0.55, 0.04, 0.45), -0.45, 0.91, 0, sinkMat, true);
      break;
    }
    case "fence": {
      for (let i = -2; i <= 2; i++) {
        addPart(new THREE.BoxGeometry(0.1, 0.9, 0.06), i * 0.4, 0.45, 0);
      }
      addPart(new THREE.BoxGeometry(1.9, 0.08, 0.04), 0, 0.3, 0.03);
      addPart(new THREE.BoxGeometry(1.9, 0.08, 0.04), 0, 0.68, 0.03);
      break;
    }
    case "grass_block": {
      const dirtMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      addPart(new THREE.BoxGeometry(1, 0.72, 1), 0, 0.36, 0, dirtMat, true);
      addPart(new THREE.BoxGeometry(1.02, 0.28, 1.02), 0, 0.86, 0);
      break;
    }
    case "brick_block": {
      const mortarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
      addPart(new THREE.BoxGeometry(0.96, 0.96, 0.96), 0, 0.5, 0, mortarMat, true);
      for (let row = 0; row < 3; row++) {
        const y = 0.18 + row * 0.32;
        addPart(new THREE.BoxGeometry(1.01, 0.24, 1.01), 0, y, 0);
      }
      break;
    }
    case "iron_block": {
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
      addPart(new THREE.BoxGeometry(0.96, 0.96, 0.96), 0, 0.5, 0);
      addPart(new THREE.BoxGeometry(1.02, 0.12, 1.02), 0, 0.06, 0, trimMat, true);
      addPart(new THREE.BoxGeometry(1.02, 0.12, 1.02), 0, 0.94, 0, trimMat, true);
      break;
    }
    case "wood_block": {
      const ringMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.8 });
      addPart(new THREE.BoxGeometry(1, 1, 1), 0, 0.5, 0);
      addPart(new THREE.BoxGeometry(1.02, 0.08, 1.02), 0, 0.5, 0, ringMat, true);
      break;
    }
    case "glass_block": {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.3 });
      addPart(new THREE.BoxGeometry(0.94, 0.94, 0.94), 0, 0.5, 0);
      addPart(new THREE.BoxGeometry(1.0, 0.06, 1.0), 0, 0.03, 0, frameMat, true);
      addPart(new THREE.BoxGeometry(1.0, 0.06, 1.0), 0, 0.97, 0, frameMat, true);
      break;
    }
    case "road": {
      const lineMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
      addPart(new THREE.BoxGeometry(4.0, 0.06, 3.6), 0, 0.03, 0);
      addPart(new THREE.BoxGeometry(1.2, 0.015, 0.14), -1.1, 0.065, 0, lineMat, true);
      addPart(new THREE.BoxGeometry(1.2, 0.015, 0.14), 1.1, 0.065, 0, lineMat, true);
      break;
    }
    case "sidewalk":
      addPart(new THREE.BoxGeometry(4.0, 0.12, 1.8), 0, 0.06, 0);
      break;
    case "roof": {
      const r1 = addPart(new THREE.BoxGeometry(3.4, 0.16, 2.2), 0, 0.45, -0.78);
      r1.rotation.x = -0.45;
      const r2 = addPart(new THREE.BoxGeometry(3.4, 0.16, 2.2), 0, 0.45, 0.78);
      r2.rotation.x = 0.45;
      break;
    }
    case "car": {
      const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.18 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.25 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.9 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.62 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.15, roughness: 0.22 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.95, roughness: 0.3 });
      addPart(new THREE.BoxGeometry(1.66, 0.42, 3.10), 0, 0.44, 0, paint);
      addPart(new THREE.BoxGeometry(1.72, 0.16, 2.72), 0, 0.28, 0, trimMat, true);
      addPart(new THREE.BoxGeometry(1.58, 0.20, 0.34), 0, 0.30, 1.42, trimMat, true);
      addPart(new THREE.BoxGeometry(1.58, 0.20, 0.34), 0, 0.30, -1.42, trimMat, true);
      addPart(new THREE.BoxGeometry(1.54, 0.16, 1.05), 0, 0.68, 0.92, paint);
      addPart(new THREE.BoxGeometry(1.54, 0.16, 0.78), 0, 0.70, -1.02, paint);
      addPart(new THREE.BoxGeometry(1.44, 0.56, 1.62), 0, 0.92, -0.06, paint);
      addPart(new THREE.BoxGeometry(1.30, 0.44, 0.10), 0, 0.94, 0.78, glassMat, true);
      addPart(new THREE.BoxGeometry(1.30, 0.40, 0.10), 0, 0.94, -0.90, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.34, 1.34), -0.73, 0.95, -0.06, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.34, 1.34), 0.73, 0.95, -0.06, glassMat, true);
      addPart(new THREE.BoxGeometry(1.40, 0.10, 1.50), 0, 1.20, -0.06, paint);
      addPart(new THREE.BoxGeometry(0.16, 0.10, 0.06), -0.86, 0.98, 0.62, trimMat, true);
      addPart(new THREE.BoxGeometry(0.16, 0.10, 0.06), 0.86, 0.98, 0.62, trimMat, true);
      addPart(new THREE.BoxGeometry(0.05, 0.05, 0.42), -0.85, 0.74, -0.10, chromeMat, true);
      addPart(new THREE.BoxGeometry(0.05, 0.05, 0.42), 0.85, 0.74, -0.10, chromeMat, true);
      addPart(new THREE.BoxGeometry(1.14, 0.20, 0.06), 0, 0.46, 1.57, trimMat, true);
      addPart(new THREE.BoxGeometry(1.30, 0.06, 0.10), 0, 0.30, 1.58, chromeMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.14, 0.05), 0, 0.46, 1.60, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }), true);
      addPart(new THREE.BoxGeometry(0.36, 0.16, 0.07), -0.56, 0.66, 1.55, headMat, true);
      addPart(new THREE.BoxGeometry(0.36, 0.16, 0.07), 0.56, 0.66, 1.55, headMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.14, 0.07), -0.58, 0.66, -1.56, tailMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.14, 0.07), 0.58, 0.66, -1.56, tailMat, true);
      addPart(new THREE.BoxGeometry(1.42, 0.07, 0.26), 0, 0.86, -1.44, trimMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.16, 0.08), -0.50, 0.78, -1.44, trimMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.16, 0.08), 0.50, 0.78, -1.44, trimMat, true);
      addPart(new THREE.CylinderGeometry(0.07, 0.07, 0.20, 10), 0.62, 0.26, -1.56, chromeMat, true);
      [[-0.82, 0.98, true], [0.82, 0.98, true], [-0.82, -1.02, false], [0.82, -1.02, false]].forEach(([wx, wz, isFront]) => {
        const w = addPart(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 18), wx, 0.31, wz, trimMat, true);
        w.rotation.z = Math.PI / 2;
        w.name = isFront ? "p3d_wheel_front" : "p3d_wheel_rear";
        const rim = addPart(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 14), wx, 0.31, wz, chromeMat, true);
        rim.rotation.z = Math.PI / 2;
      });
      break;
    }
    case "motorbike": {
      const frameMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.32 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8, metalness: 0.2 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.12, metalness: 0.95 });
      const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.05 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.1, roughness: 0.2 });
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.9, roughness: 0.3 });
      const fw = addPart(new THREE.CylinderGeometry(0.30, 0.30, 0.11, 20), 0, 0.30, 0.74, darkMat, true);
      fw.rotation.z = Math.PI / 2;
      fw.name = "p3d_wheel_front";
      const rw = addPart(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 20), 0, 0.31, -0.66, darkMat, true);
      rw.rotation.z = Math.PI / 2;
      rw.name = "p3d_wheel_rear";
      const fr = addPart(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), 0, 0.30, 0.74, chromeMat, true);
      fr.rotation.z = Math.PI / 2;
      const rr = addPart(new THREE.CylinderGeometry(0.17, 0.17, 0.15, 14), 0, 0.31, -0.66, chromeMat, true);
      rr.rotation.z = Math.PI / 2;
      addPart(new THREE.BoxGeometry(0.20, 0.20, 1.30), 0, 0.50, 0.02, frameMat);
      addPart(new THREE.BoxGeometry(0.34, 0.30, 0.40), 0, 0.44, -0.10, darkMat, true);
      addPart(new THREE.BoxGeometry(0.24, 0.24, 0.16), 0, 0.56, 0.22, chromeMat, true);
      addPart(new THREE.BoxGeometry(0.32, 0.26, 0.52), 0, 0.72, 0.20, frameMat);
      addPart(new THREE.BoxGeometry(0.28, 0.06, 0.30), 0, 0.86, 0.20, chromeMat, true);
      addPart(new THREE.BoxGeometry(0.30, 0.13, 0.62), 0, 0.70, -0.30, seatMat, true);
      addPart(new THREE.BoxGeometry(0.26, 0.10, 0.34), 0, 0.62, -0.62, frameMat, true);
      addPart(new THREE.BoxGeometry(0.18, 0.07, 0.06), 0, 0.58, -0.79, tailMat, true);
      addPart(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 10), -0.15, 0.58, 0.66, chromeMat, true).rotation.x = 0.22;
      addPart(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 10), 0.15, 0.58, 0.66, chromeMat, true).rotation.x = 0.22;
      addPart(new THREE.BoxGeometry(0.64, 0.05, 0.05), 0, 0.90, 0.58, chromeMat, true);
      addPart(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), -0.30, 0.90, 0.52, darkMat, true).rotation.z = Math.PI / 2;
      addPart(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), 0.30, 0.90, 0.52, darkMat, true).rotation.z = Math.PI / 2;
      addPart(new THREE.SphereGeometry(0.10, 12, 12), 0, 0.82, 0.66, headMat, true);
      addPart(new THREE.BoxGeometry(0.20, 0.10, 0.06), 0, 0.82, 0.72, chromeMat, true);
      addPart(new THREE.CylinderGeometry(0.055, 0.07, 0.72, 10), 0.20, 0.34, -0.34, chromeMat, true).rotation.x = Math.PI / 2;
      addPart(new THREE.BoxGeometry(0.26, 0.04, 0.42), 0, 0.44, 0.80, frameMat, true);
      addPart(new THREE.BoxGeometry(0.26, 0.04, 0.34), 0, 0.46, -0.78, frameMat, true);
      addPart(new THREE.BoxGeometry(0.05, 0.30, 0.05), -0.22, 0.16, -0.10, darkMat, true).rotation.z = 0.3;
      break;
    }
    case "airplane": {
      const skinMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.30, metalness: 0.30 });
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.26, metalness: 0.35 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.55 });
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 });
      const lightMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.0, roughness: 0.2 });
      const body = addPart(new THREE.CylinderGeometry(0.42, 0.34, 4.20, 20), 0, 1.00, 0, skinMat);
      body.rotation.x = Math.PI / 2;
      addPart(new THREE.ConeGeometry(0.42, 0.72, 20), 0, 1.00, 2.42, skinMat).rotation.x = Math.PI / 2;
      addPart(new THREE.ConeGeometry(0.34, 0.95, 16), 0, 1.02, -2.56, skinMat).rotation.x = -Math.PI / 2;
      addPart(new THREE.BoxGeometry(0.86, 0.16, 3.20), 0, 0.98, 0.10, metalMat, true);
      addPart(new THREE.BoxGeometry(5.40, 0.10, 1.02), 0, 1.00, 0.28, wingMat, true);
      addPart(new THREE.BoxGeometry(0.10, 0.34, 0.86), -2.68, 1.10, 0.28, wingMat, true);
      addPart(new THREE.BoxGeometry(0.10, 0.34, 0.86), 2.68, 1.10, 0.28, wingMat, true);
      addPart(new THREE.BoxGeometry(1.90, 0.08, 0.52), 0, 1.00, -1.90, wingMat, true);
      addPart(new THREE.BoxGeometry(0.10, 0.72, 0.62), 0, 1.36, -1.92, wingMat, true);
      [-1.36, 1.36].forEach((ex) => {
        const nac = addPart(new THREE.CylinderGeometry(0.21, 0.19, 1.05, 14), ex, 0.90, 0.30, metalMat, true);
        nac.rotation.x = Math.PI / 2;
        addPart(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), ex, 0.90, 0.84, metalMat, true).rotation.x = Math.PI / 2;
        const prop = addPart(new THREE.BoxGeometry(0.98, 0.07, 0.045), ex, 0.90, 0.94, metalMat, true);
        prop.name = "p3d_rotor";
        addPart(new THREE.BoxGeometry(0.07, 0.98, 0.045), ex, 0.90, 0.94, metalMat, true);
      });
      addPart(new THREE.BoxGeometry(0.62, 0.24, 0.92), 0, 1.30, 1.62, glassMat, true);
      addPart(new THREE.BoxGeometry(0.72, 0.30, 0.10), 0, 1.18, 2.02, glassMat, true);
      for (let i = 0; i < 5; i++) {
        addPart(new THREE.BoxGeometry(0.06, 0.11, 0.14), -0.40, 1.16, 0.55 - i * 0.42, glassMat, true);
        addPart(new THREE.BoxGeometry(0.06, 0.11, 0.14), 0.40, 1.16, 0.55 - i * 0.42, glassMat, true);
      }
      [[-0.62, 1.35], [0.62, 1.35], [-0.62, -0.95], [0.62, -0.95]].forEach(([gx, gz]) => {
        addPart(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 8), gx, 0.60, gz, metalMat, true);
        const gw = addPart(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), gx, 0.30, gz, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }), true);
        gw.rotation.z = Math.PI / 2;
      });
      addPart(new THREE.SphereGeometry(0.07, 10, 10), -2.70, 1.20, 0.28, lightMat, true);
      addPart(new THREE.SphereGeometry(0.07, 10, 10), 2.70, 1.20, 0.28, lightMat, true);
      break;
    }
    case "truck": {
      const cabMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.34, metalness: 0.22 });
      const cargoMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, metalness: 0.12 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.35 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.6 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.05, roughness: 0.2 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.9 });
      addPart(new THREE.BoxGeometry(1.92, 1.20, 1.30), 0, 0.98, 1.24, cabMat);
      addPart(new THREE.BoxGeometry(1.80, 0.46, 0.08), 0, 1.22, 1.88, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.42, 0.72), -0.96, 1.20, 1.20, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.42, 0.72), 0.96, 1.20, 1.20, glassMat, true);
      addPart(new THREE.BoxGeometry(2.00, 0.14, 0.90), 0, 1.56, 1.30, cabMat);
      addPart(new THREE.BoxGeometry(2.06, 1.72, 3.10), 0, 1.24, -0.90, cargoMat, true);
      addPart(new THREE.BoxGeometry(2.10, 0.10, 3.16), 0, 2.12, -0.90, trimMat, true);
      [-1.5, -0.9, -0.3].forEach((cz) => {
        addPart(new THREE.BoxGeometry(2.10, 0.06, 0.06), 0, 1.30, cz, trimMat, true);
      });
      addPart(new THREE.BoxGeometry(2.00, 0.22, 0.16), 0, 0.46, 1.94, trimMat, true);
      addPart(new THREE.BoxGeometry(1.62, 0.26, 0.06), 0, 0.78, 1.92, chromeMat, true);
      addPart(new THREE.CylinderGeometry(0.09, 0.09, 1.30, 10), 1.06, 1.46, 0.72, chromeMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.16, 0.07), -0.68, 0.74, 1.92, headMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.16, 0.07), 0.68, 0.74, 1.92, headMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.24, 0.10), -1.06, 1.34, 1.62, trimMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.24, 0.10), 1.06, 1.34, 1.62, trimMat, true);
      [[-0.92, 1.28, true], [0.92, 1.28, true], [-0.92, -1.42, false], [0.92, -1.42, false], [-0.92, -0.52, false], [0.92, -0.52, false]].forEach(([wx, wz, isFront]) => {
        const w = addPart(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18), wx, 0.36, wz, trimMat, true);
        w.rotation.z = Math.PI / 2;
        if (isFront) w.name = "p3d_wheel_front";
        else if (wz === -1.42) w.name = "p3d_wheel_rear";
      });
      break;
    }
    case "helicopter": {
      const skinMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.28 });
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.05, metalness: 0.45, transparent: true, opacity: 0.6 });
      const lightMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.1, roughness: 0.2 });
      addPart(new THREE.BoxGeometry(1.24, 0.96, 2.10), 0, 0.96, 0.20, skinMat);
      addPart(new THREE.BoxGeometry(1.10, 0.74, 0.62), 0, 0.98, 1.44, skinMat);
      addPart(new THREE.BoxGeometry(0.96, 0.52, 0.10), 0, 1.04, 1.72, glassMat, true);
      addPart(new THREE.BoxGeometry(0.10, 0.50, 0.86), -0.58, 1.04, 0.86, glassMat, true);
      addPart(new THREE.BoxGeometry(0.10, 0.50, 0.86), 0.58, 1.04, 0.86, glassMat, true);
      addPart(new THREE.BoxGeometry(0.26, 0.26, 1.90), 0, 0.94, -1.62, skinMat);
      addPart(new THREE.BoxGeometry(0.10, 0.70, 0.36), 0, 1.22, -2.44, skinMat);
      addPart(new THREE.BoxGeometry(0.08, 0.08, 0.44), 0, 1.10, -2.66, skinMat);
      const tailRotor = addPart(new THREE.BoxGeometry(0.07, 0.90, 0.05), 0.10, 1.10, -2.62, metalMat, true);
      tailRotor.name = "p3d_rotor_tail";
      addPart(new THREE.CylinderGeometry(0.10, 0.12, 0.24, 12), 0, 1.58, 0.16, metalMat, true);
      const rotor = addPart(new THREE.BoxGeometry(3.60, 0.06, 0.18), 0, 1.72, 0.16, metalMat, true);
      rotor.name = "p3d_rotor";
      addPart(new THREE.BoxGeometry(0.18, 0.06, 3.60), 0, 1.78, 0.16, metalMat, true);
      addPart(new THREE.SphereGeometry(0.09, 10, 10), 0, 1.86, 0.16, metalMat, true);
      [-0.62, 0.62].forEach((sx) => {
        addPart(new THREE.BoxGeometry(0.10, 0.10, 2.20), sx, 0.10, 0.16, metalMat, true);
        addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8), sx * 0.8, 0.36, 0.84, metalMat, true);
        addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 8), sx * 0.8, 0.36, -0.60, metalMat, true);
      });
      addPart(new THREE.SphereGeometry(0.09, 10, 10), 0, 0.66, 1.70, lightMat, true);
      addPart(new THREE.SphereGeometry(0.07, 10, 10), -0.62, 1.34, -0.90, new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.0 }), true);
      break;
    }
    case "boat": {
      const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.16 });
      const deckMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.72, metalness: 0.05 });
      const cabMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.14 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.6 });
      addPart(new THREE.BoxGeometry(1.52, 0.50, 2.60), 0, 0.30, -0.10, hullMat);
      addPart(new THREE.ConeGeometry(0.78, 1.00, 4), 0, 0.30, 1.70, hullMat).rotation.set(Math.PI / 2, Math.PI / 4, 0);
      addPart(new THREE.BoxGeometry(1.30, 0.10, 2.40), 0, 0.58, -0.06, deckMat, true);
      addPart(new THREE.BoxGeometry(1.58, 0.10, 0.90), 0, 0.60, -1.20, hullMat, true);
      addPart(new THREE.BoxGeometry(1.02, 0.66, 1.10), 0, 0.92, -0.34, cabMat, true);
      addPart(new THREE.BoxGeometry(0.90, 0.34, 0.08), 0, 0.98, 0.22, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.30, 0.80), -0.54, 1.00, -0.34, glassMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.30, 0.80), 0.54, 1.00, -0.34, glassMat, true);
      addPart(new THREE.BoxGeometry(1.12, 0.10, 1.20), 0, 1.28, -0.34, cabMat, true);
      [-0.62, 0.62].forEach((rx) => {
        addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), rx, 0.78, 0.78, trimMat, true);
      });
      addPart(new THREE.CylinderGeometry(0.04, 0.04, 1.60, 10), 0, 1.44, -1.00, trimMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.06, 0.90), 0, 1.90, -1.00, trimMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.14, 0.42), -0.34, 0.70, 0.52, trimMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.14, 0.42), 0.34, 0.70, 0.52, trimMat, true);
      addPart(new THREE.BoxGeometry(0.42, 0.34, 0.36), 0, 0.56, -1.66, trimMat, true);
      addPart(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 12), -0.72, 0.48, 0.30, new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }), true);
      addPart(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 12), 0.72, 0.48, 0.30, new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }), true);
      break;
    }
    case "button": {
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.4 });
      const capMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.15 });
      addPart(new THREE.BoxGeometry(0.66, 0.14, 0.66), 0, 0.07, 0, baseMat, true);
      addPart(new THREE.CylinderGeometry(0.235, 0.26, 0.06, 18), 0, 0.16, 0, baseMat, true);
      const cap = addPart(new THREE.CylinderGeometry(0.175, 0.195, 0.12, 18), 0, 0.235, 0, capMat, true);
      cap.name = "p3d_button_cap";
      addPart(new THREE.TorusGeometry(0.24, 0.018, 6, 20), 0, 0.19, 0, new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.55 }), true).rotation.x = Math.PI / 2;
      break;
    }
    case "lever": {
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.45 });
      const handleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.9 });
      const knobMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.45, roughness: 0.35 });
      addPart(new THREE.BoxGeometry(0.52, 0.16, 0.52), 0, 0.08, 0, baseMat, true);
      addPart(new THREE.CylinderGeometry(0.14, 0.16, 0.10, 14), 0, 0.20, 0, baseMat, true);
      const handle = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.62, 10), handleMat);
      rod.position.set(0, 0.31, 0);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 12), knobMat);
      knob.position.set(0, 0.64, 0);
      handle.add(rod, knob);
      handle.position.set(0, 0.24, 0);
      handle.rotation.x = -0.45;
      handle.name = "p3d_lever_handle";
      handle.traverse((c) => { if (c.isMesh) c.castShadow = true; });
      group.add(handle);
      addPart(new THREE.BoxGeometry(0.40, 0.03, 0.10), 0, 0.17, 0.20, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.5 }), true);
      break;
    }
    case "chest": {
      const woodMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72, metalness: 0.06 });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.28, metalness: 0.85 });
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x5b3a1b, roughness: 0.8 });
      addPart(new THREE.BoxGeometry(0.92, 0.56, 0.62), 0, 0.28, 0, woodMat, true);
      addPart(new THREE.BoxGeometry(0.96, 0.06, 0.66), 0, 0.10, 0, darkWood, true);
      addPart(new THREE.BoxGeometry(0.08, 0.60, 0.66), -0.30, 0.30, 0, bandMat, true);
      addPart(new THREE.BoxGeometry(0.08, 0.60, 0.66), 0.30, 0.30, 0, bandMat, true);
      const lid = new THREE.Group();
      const lidBox = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.20, 0.64), woodMat);
      lidBox.position.set(0, 0.10, 0.31);
      const lidBandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.68), bandMat);
      lidBandL.position.set(-0.30, 0.10, 0.31);
      const lidBandR = lidBandL.clone();
      lidBandR.position.x = 0.30;
      lid.add(lidBox, lidBandL, lidBandR);
      lid.position.set(0, 0.56, -0.31);
      lid.name = "p3d_chest_lid";
      lid.traverse((c) => { if (c.isMesh) c.castShadow = true; });
      group.add(lid);
      addPart(new THREE.BoxGeometry(0.16, 0.18, 0.06), 0, 0.42, 0.32, bandMat, true);
      addPart(new THREE.SphereGeometry(0.045, 8, 8), 0, 0.42, 0.36, darkWood, true);
      break;
    }
    case "teleport_pad": {
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
      const glowMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 1.35, roughness: 0.2, transparent: true, opacity: 0.92 });
      addPart(new THREE.CylinderGeometry(0.92, 0.98, 0.14, 24), 0, 0.07, 0, baseMat, true);
      addPart(new THREE.TorusGeometry(0.78, 0.055, 8, 28), 0, 0.17, 0, glowMat, true).rotation.x = Math.PI / 2;
      addPart(new THREE.TorusGeometry(0.52, 0.035, 8, 24), 0, 0.19, 0, glowMat, true).rotation.x = Math.PI / 2;
      const beam = addPart(new THREE.CylinderGeometry(0.52, 0.78, 1.70, 20, 1, true), 0, 1.02, 0, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }), true);
      beam.name = "p3d_teleport_beam";
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addPart(new THREE.BoxGeometry(0.12, 0.16, 0.12), Math.cos(a) * 0.90, 0.16, Math.sin(a) * 0.90, glowMat, true);
      }
      break;
    }
    case "bounce_pad": {
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.5 });
      const topMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 });
      addPart(new THREE.CylinderGeometry(0.78, 0.82, 0.14, 22), 0, 0.07, 0, rimMat, true);
      addPart(new THREE.CylinderGeometry(0.66, 0.66, 0.10, 22), 0, 0.18, 0, topMat, true);
      addPart(new THREE.TorusGeometry(0.66, 0.045, 8, 24), 0, 0.22, 0, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }), true).rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        addPart(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 8), -0.30 + i * 0.30, 0.10, 0, new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 }), true).rotation.z = Math.PI / 2;
      }
      const arrow = addPart(new THREE.ConeGeometry(0.18, 0.26, 4), 0, 0.46, 0, topMat, true);
      arrow.name = "p3d_bounce_arrow";
      break;
    }
    case "vending": {
      const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42, metalness: 0.25 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.4 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
      const neonMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.0, roughness: 0.2 });
      addPart(new THREE.BoxGeometry(1.02, 1.92, 0.72), 0, 0.96, 0, bodyMat);
      addPart(new THREE.BoxGeometry(0.86, 1.18, 0.06), 0, 1.16, 0.37, glassMat, true);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          addPart(new THREE.BoxGeometry(0.13, 0.20, 0.05), -0.30 + c * 0.20, 1.48 - r * 0.34, 0.34, new THREE.MeshStandardMaterial({ color: [0xef4444, 0x22c55e, 0xfacc15, 0x38bdf8][c], roughness: 0.6 }), true);
        }
      }
      addPart(new THREE.BoxGeometry(0.62, 0.10, 0.05), 0, 0.46, 0.37, neonMat, true);
      addPart(new THREE.BoxGeometry(0.30, 0.14, 0.16), 0, 0.24, 0.36, darkMat, true);
      addPart(new THREE.BoxGeometry(0.98, 0.10, 0.06), 0, 1.85, 0.35, neonMat, true);
      break;
    }
    case "lantern": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.75 });
      const glassMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.9, roughness: 0.25, transparent: true, opacity: 0.9 });
      addPart(new THREE.CylinderGeometry(0.16, 0.22, 0.14, 14), 0, 0.07, 0, poleMat, true);
      addPart(new THREE.CylinderGeometry(0.055, 0.065, 2.20, 10), 0, 1.14, 0, poleMat, true);
      addPart(new THREE.BoxGeometry(0.34, 0.06, 0.34), 0, 2.26, 0, poleMat, true);
      const glass = addPart(new THREE.BoxGeometry(0.30, 0.40, 0.30), 0, 2.02, 0, glassMat, true);
      glass.name = "p3d_lantern_glass";
      addPart(new THREE.ConeGeometry(0.28, 0.16, 4), 0, 2.30, 0, poleMat, true).rotation.y = Math.PI / 4;
      addPart(new THREE.BoxGeometry(0.10, 0.08, 0.10), 0, 1.80, 0, poleMat, true);
      break;
    }
    case "checkpoint": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
      const flagMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: new THREE.Color(colorHex), emissiveIntensity: 0.35, roughness: 0.45, side: THREE.DoubleSide });
      addPart(new THREE.CylinderGeometry(0.20, 0.26, 0.12, 14), 0, 0.06, 0, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }), true);
      addPart(new THREE.CylinderGeometry(0.035, 0.045, 2.30, 10), 0, 1.20, 0, poleMat, true);
      addPart(new THREE.SphereGeometry(0.08, 10, 10), 0, 2.38, 0, poleMat, true);
      const flag = addPart(new THREE.BoxGeometry(0.60, 0.38, 0.03), 0.32, 2.06, 0, flagMat, true);
      flag.name = "p3d_flag";
      addPart(new THREE.TorusGeometry(0.30, 0.035, 6, 18), 0, 0.14, 0, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 }), true).rotation.x = Math.PI / 2;
      break;
    }
    case "breakable_crate": {
      const woodMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.78, metalness: 0.04 });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const body = addPart(new THREE.BoxGeometry(0.94, 0.94, 0.94), 0, 0.47, 0, woodMat, true);
      body.name = "p3d_crate_body";
      [0.47, -0.47].forEach((ex) => {
        addPart(new THREE.BoxGeometry(0.06, 0.98, 0.98), ex, 0.47, 0, edgeMat, true);
      });
      [0.47, -0.47].forEach((ez) => {
        addPart(new THREE.BoxGeometry(0.98, 0.06, 0.06), 0, 0.94, ez, edgeMat, true);
        addPart(new THREE.BoxGeometry(0.98, 0.06, 0.06), 0, 0.02, ez, edgeMat, true);
      });
      addPart(new THREE.BoxGeometry(0.98, 0.06, 0.06), 0, 0.94, 0, edgeMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.98, 0.06), 0, 0.47, 0.47, edgeMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.30, 0.02), 0, 0.62, 0.48, new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 }), true).rotation.z = 0.5;
      break;
    }
    case "target_dummy": {
      const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.6 });
      const ringMatA = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
      const ringMatB = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
      addPart(new THREE.BoxGeometry(0.90, 0.10, 0.60), 0, 0.05, 0, standMat, true);
      addPart(new THREE.CylinderGeometry(0.06, 0.07, 1.20, 10), 0, 0.68, -0.10, standMat, true);
      const board = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.10, 24), ringMatA);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24), ringMatB);
      const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24), ringMatA);
      const b4 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.5 }));
      b1.rotation.x = b2.rotation.x = b3.rotation.x = b4.rotation.x = Math.PI / 2;
      board.add(b1, b2, b3, b4);
      board.position.set(0, 1.32, -0.06);
      board.name = "p3d_target_board";
      board.traverse((c) => { if (c.isMesh) c.castShadow = true; });
      group.add(board);
      break;
    }
    case "bench": {
      const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
      addPart(new THREE.BoxGeometry(1.6, 0.08, 0.55), 0, 0.45, 0);
      addPart(new THREE.BoxGeometry(1.6, 0.48, 0.07), 0, 0.72, -0.24);
      [[-0.68, -0.2], [0.68, -0.2], [-0.68, 0.2], [0.68, 0.2]].forEach(([lx, lz]) => {
        addPart(new THREE.BoxGeometry(0.06, 0.44, 0.06), lx, 0.22, lz, legMat, true);
      });
      break;
    }
    case "streetlamp": {
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.95 });
      addPart(new THREE.CylinderGeometry(0.14, 0.2, 0.2, 12), 0, 0.1, 0);
      addPart(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 10), 0, 1.7, 0);
      addPart(new THREE.BoxGeometry(0.65, 0.07, 0.12), 0.28, 3.25, 0);
      addPart(new THREE.SphereGeometry(0.13, 12, 12), 0.52, 3.16, 0, bulbMat, true);
      break;
    }
    case "pine_tree": {
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      addPart(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 10), 0, 0.4, 0, trunkMat, true);
      addPart(new THREE.ConeGeometry(0.85, 1.1, 12), 0, 1.2, 0);
      addPart(new THREE.ConeGeometry(0.65, 0.95, 12), 0, 1.78, 0);
      addPart(new THREE.ConeGeometry(0.42, 0.75, 12), 0, 2.28, 0);
      break;
    }
    case "crate": {
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      addPart(new THREE.BoxGeometry(0.85, 0.85, 0.85), 0, 0.425, 0);
      addPart(new THREE.BoxGeometry(0.9, 0.1, 0.9), 0, 0.82, 0, trimMat, true);
      addPart(new THREE.BoxGeometry(0.9, 0.1, 0.9), 0, 0.05, 0, trimMat, true);
      break;
    }
    case "barrier": {
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
      addPart(new THREE.BoxGeometry(1.5, 0.14, 0.12), 0, 0.65, 0);
      addPart(new THREE.BoxGeometry(0.4, 0.15, 0.13), 0, 0.65, 0, stripeMat, true);
      addPart(new THREE.BoxGeometry(0.1, 0.75, 0.32), -0.6, 0.375, 0);
      addPart(new THREE.BoxGeometry(0.1, 0.75, 0.32), 0.6, 0.375, 0);
      break;
    }
    case "signpost": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 });
      addPart(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 10), 0, 1.05, 0, poleMat, true);
      addPart(new THREE.BoxGeometry(0.65, 0.55, 0.06), 0, 2.05, 0);
      break;
    }
    case "invisible_block": {
      const invMat = new THREE.MeshBasicMaterial({
        color: colorHex || "#38bdf8",
        transparent: true,
        opacity: 0.22,
        depthWrite: false
      });
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const m = new THREE.Mesh(boxGeo, invMat);
      m.position.set(0, 0.5, 0);
      m.userData.fixedMat = true;
      group.add(m);
      const edges = new THREE.EdgesGeometry(boxGeo);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x06b6d4 }));
      line.position.set(0, 0.5, 0);
      group.add(line);
      break;
    }
    case "sit_block": {
      const arrowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      addPart(new THREE.BoxGeometry(0.72, 0.22, 0.72), 0, 0.11, 0);
      addPart(new THREE.ConeGeometry(0.14, 0.28, 4), 0, 0.24, 0.16, arrowMat, true).rotation.x = Math.PI / 2;
      break;
    }
    case "interior_seat_block": {
      const cabMat = new THREE.MeshBasicMaterial({
        color: colorHex || "#8b5cf6",
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      });
      const seatBaseMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.6 });
      const arrowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 });
      const boxGeo = new THREE.BoxGeometry(0.75, 0.75, 0.75);
      const vol = new THREE.Mesh(boxGeo, cabMat);
      vol.position.set(0, 0.375, 0);
      vol.userData.fixedMat = true;
      group.add(vol);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0xa78bfa }));
      edges.position.set(0, 0.375, 0);
      group.add(edges);
      addPart(new THREE.BoxGeometry(0.5, 0.12, 0.46), 0, 0.18, 0, seatBaseMat, true);
      addPart(new THREE.BoxGeometry(0.5, 0.45, 0.1), 0, 0.42, -0.2, seatBaseMat, true);
      addPart(new THREE.ConeGeometry(0.12, 0.26, 4), 0, 0.28, 0.24, arrowMat, true).rotation.x = Math.PI / 2;
      break;
    }
    case "fridge": {
      const handleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
      const seamMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
      addPart(new THREE.BoxGeometry(0.85, 1.92, 0.78), 0, 0.96, 0);
      addPart(new THREE.BoxGeometry(0.86, 0.03, 0.79), 0, 1.32, 0, seamMat, true);
      addPart(new THREE.BoxGeometry(0.04, 0.36, 0.05), 0.32, 1.56, 0.41, handleMat, true);
      addPart(new THREE.BoxGeometry(0.04, 0.56, 0.05), 0.32, 0.88, 0.41, handleMat, true);
      break;
    }
    case "shelf": {
      const bookA = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
      const bookB = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.6 });
      const bookC = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.6 });
      addPart(new THREE.BoxGeometry(0.06, 1.85, 0.4), -0.67, 0.925, 0);
      addPart(new THREE.BoxGeometry(0.06, 1.85, 0.4), 0.67, 0.925, 0);
      [0.1, 0.62, 1.18, 1.76].forEach((sy) => {
        addPart(new THREE.BoxGeometry(1.36, 0.05, 0.4), 0, sy, 0);
      });
      addPart(new THREE.BoxGeometry(0.14, 0.28, 0.24), -0.4, 0.78, 0, bookA, true);
      addPart(new THREE.BoxGeometry(0.12, 0.24, 0.24), -0.25, 0.76, 0, bookB, true);
      addPart(new THREE.BoxGeometry(0.2, 0.22, 0.22), 0.32, 1.32, 0, bookC, true);
      break;
    }
    case "balcony": {
      const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
      addPart(new THREE.BoxGeometry(3.2, 0.12, 1.2), 0, 0.06, 0);
      addPart(new THREE.BoxGeometry(3.2, 0.06, 0.06), 0, 1.0, 0.57, railMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.06, 1.2), -1.57, 1.0, 0, railMat, true);
      addPart(new THREE.BoxGeometry(0.06, 0.06, 1.2), 1.57, 1.0, 0, railMat, true);
      [-1.55, -0.78, 0, 0.78, 1.55].forEach((px) => {
        addPart(new THREE.BoxGeometry(0.05, 0.9, 0.05), px, 0.54, 0.57, railMat, true);
      });
      break;
    }
    case "shop_awning": {
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
      const signMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.35 });
      const tilt = addPart(new THREE.BoxGeometry(3.4, 0.08, 1.3), 0, 0.28, 0);
      tilt.rotation.x = 0.24;
      [-1.1, 0, 1.1].forEach((sx) => {
        const s = addPart(new THREE.BoxGeometry(0.55, 0.09, 1.31), sx, 0.28, 0, stripeMat, true);
        s.rotation.x = 0.24;
      });
      addPart(new THREE.BoxGeometry(2.2, 0.34, 0.1), 0, 0.62, -0.45, signMat, true);
      break;
    }
    case "traffic_light": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 });
      const yelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.1 });
      const grnMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.1 });
      addPart(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 10), 0, 1.8, 0, poleMat, true);
      addPart(new THREE.BoxGeometry(0.32, 0.92, 0.28), 0, 3.2, 0);
      const rBulb = addPart(new THREE.SphereGeometry(0.09, 10, 10), 0, 3.46, 0.14, redMat, true);
      const yBulb = addPart(new THREE.SphereGeometry(0.09, 10, 10), 0, 3.2, 0.14, yelMat, true);
      const gBulb = addPart(new THREE.SphereGeometry(0.09, 10, 10), 0, 2.94, 0.14, grnMat, true);
      rBulb.name = "tl_red";
      yBulb.name = "tl_yel";
      gBulb.name = "tl_grn";
      break;
    }
    case "toilet": {
      const seatMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 });
      const btnMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });
      addPart(new THREE.CylinderGeometry(0.18, 0.14, 0.38, 12), 0, 0.19, 0.06);
      addPart(new THREE.CylinderGeometry(0.22, 0.18, 0.16, 12), 0, 0.42, 0.08);
      addPart(new THREE.BoxGeometry(0.38, 0.44, 0.18), 0, 0.62, -0.18);
      addPart(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 12), 0, 0.51, 0.08, seatMat, true);
      addPart(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), 0, 0.85, -0.18, btnMat, true);
      break;
    }
    case "side_road": {
      const lineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
      addPart(new THREE.BoxGeometry(4.0, 0.05, 2.4), 0, 0.025, 0);
      addPart(new THREE.BoxGeometry(1.1, 0.055, 0.08), 0, 0.03, 0, lineMat, true);
      break;
    }
    case "roundabout": {
      const grassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
      const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
      addPart(new THREE.CylinderGeometry(5.6, 5.6, 0.06, 24), 0, 0.03, 0);
      addPart(new THREE.CylinderGeometry(2.6, 2.7, 0.16, 20), 0, 0.08, 0, curbMat, true);
      addPart(new THREE.CylinderGeometry(2.2, 2.2, 0.22, 20), 0, 0.11, 0, grassMat, true);
      break;
    }
    case "fountain": {
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, roughness: 0.1 });
      addPart(new THREE.CylinderGeometry(1.8, 2.0, 0.45, 16), 0, 0.225, 0);
      addPart(new THREE.CylinderGeometry(1.55, 1.55, 0.12, 16), 0, 0.36, 0, waterMat, true);
      addPart(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 12), 0, 0.75, 0);
      addPart(new THREE.CylinderGeometry(0.75, 0.25, 0.22, 14), 0, 1.25, 0);
      break;
    }
    case "crosswalk": {
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      for (let i = -1.35; i <= 1.35; i += 0.54) {
        addPart(new THREE.BoxGeometry(0.32, 0.025, 1.8), i, 0.038, 0, stripeMat, true);
      }
      break;
    }
    case "utility_pole": {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.45 });
      const insMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
      addPart(new THREE.CylinderGeometry(0.08, 0.11, 4.5, 10), 0, 2.25, 0, poleMat, true);
      addPart(new THREE.BoxGeometry(1.1, 0.08, 0.08), 0, 4.2, 0, poleMat, true);
      [-0.45, 0, 0.45].forEach((ix) => {
        addPart(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), ix, 4.28, 0, insMat, true);
      });
      break;
    }
    case "bus_stop": {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1 });
      const seatMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
      addPart(new THREE.BoxGeometry(0.08, 2.35, 0.08), -1.45, 1.175, -0.55, frameMat, true);
      addPart(new THREE.BoxGeometry(0.08, 2.35, 0.08), 1.45, 1.175, -0.55, frameMat, true);
      addPart(new THREE.BoxGeometry(2.9, 1.9, 0.05), 0, 1.15, -0.55, glassMat, true);
      addPart(new THREE.BoxGeometry(3.2, 0.1, 1.4), 0, 2.4, 0);
      addPart(new THREE.BoxGeometry(1.8, 0.08, 0.44), 0, 0.46, -0.25, seatMat, true);
      break;
    }
    case "flower_bed": {
      const boxMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
      const soilMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
      const f1 = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 });
      const f2 = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      addPart(new THREE.BoxGeometry(2.2, 0.32, 0.9), 0, 0.16, 0, boxMat, true);
      addPart(new THREE.BoxGeometry(2.04, 0.06, 0.74), 0, 0.33, 0, soilMat, true);
      [-0.65, 0, 0.65].forEach((fx, idx) => {
        addPart(new THREE.SphereGeometry(0.22, 8, 8), fx, 0.44, 0, leafMat, true);
        addPart(new THREE.SphereGeometry(0.11, 8, 8), fx, 0.56, 0.05, idx % 2 === 0 ? f1 : f2, true);
      });
      break;
    }
    case "terrain_ridge": {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
      const grassTopMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 });
      addPart(new THREE.ConeGeometry(8.5, 13.5, 7), 0, 6.75, 0);
      addPart(new THREE.ConeGeometry(6.2, 10.2, 6), -5.2, 5.1, 2.0, rockMat, true);
      addPart(new THREE.ConeGeometry(5.8, 9.4, 6), 5.0, 4.7, -1.8, rockMat, true);
      addPart(new THREE.CylinderGeometry(3.2, 5.2, 3.0, 7), 0, 1.5, 0, grassTopMat, true);
      break;
    }
    default:
      addPart(new THREE.BoxGeometry(1, 1, 1), 0, 0.5, 0);
  }

  if (P3D_STUD_TYPES.has(type)) {
    try { p3dAddStuds(THREE, group, colorHex || "#10a37f", type); } catch {}
  }

  group.userData = {
    id: p3dGenId(),
    isP3DItem: true,
    type,
    name: p3dFindCatalogItem(type).name,
    color: colorHex,
    matType: matType || "matte",
    locked: false,
    physicsEnabled: false,
    hasCollision: true,
    velY: 0,
    sleeping: false,
    parentId: null,
    attachFace: "custom",
    seatYaw: 0,
    seatOffY: 0
  };
  return group;
}

let p3dPrevCatIdx = 0;
function p3dRenderCatalog(cat) {
  const nextCat = cat || p3dActiveCat;
  const tabsEl = $("#p3dCatTabs");
  const tabBtns = Array.from($$("#p3dCatTabs .p3d-cat-tab"));
  const nextIdx = Math.max(0, tabBtns.findIndex((b) => b.dataset.cat === nextCat));
  const dir = nextIdx >= p3dPrevCatIdx ? 1 : -1;
  const changed = nextCat !== p3dActiveCat;
  p3dPrevCatIdx = nextIdx;
  p3dActiveCat = nextCat;
  const grid = $("#p3dCatGrid");
  if (!grid) return;
  const list = P3D_CATALOG[p3dActiveCat] || [];
  grid.replaceChildren();
  list.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "p3d-item-card";
    btn.innerHTML = `<span class="p3d-item-name">${p3dEsc(item.name)}</span>`;
    btn.addEventListener("click", () => p3dAddItem(item.type, item.color, item.mat));
    grid.appendChild(btn);
  });
  let activeBtn = null;
  tabBtns.forEach((b) => {
    const on = b.dataset.cat === p3dActiveCat;
    b.classList.toggle("is-on", on);
    if (on) activeBtn = b;
  });
  if (tabsEl && activeBtn) requestAnimationFrame(() => p3dSyncTabPill(tabsEl, activeBtn));
  if (changed) p3dAnimateTab(grid, dir);
}

function openPlanner3D() {
  ensurePlanner3DModal();
  initPlanner3DUIBindings();
  openModal("planner3dModal");
  p3dSyncModalRotation("planner3dModal");
  if (window.innerWidth <= 900 && screen.orientation && typeof screen.orientation.lock === "function") {
    screen.orientation.lock("landscape").catch(() => {});
  }
  p3dRenderCatalog(p3dActiveCat);
  p3dBoot();
  setTimeout(p3dResize, 80);
}

function p3dCreateInfiniteGrid(THREE) {
  const geo = new THREE.PlaneGeometry(4000, 4000);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    uniforms: {
      uColorMinor: { value: new THREE.Color(0xcbd5e1) },
      uColorMajor: { value: new THREE.Color(0x94a3b8) },
      uFadeDist: { value: 180.0 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 uColorMinor;
      uniform vec3 uColorMajor;
      uniform float uFadeDist;

      float gridLine(vec2 coord, float stepSize, float thickness) {
        vec2 c = coord / stepSize;
        vec2 grid = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), vec2(0.0001));
        float line = min(grid.x, grid.y);
        return 1.0 - min(line / thickness, 1.0);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float minor = gridLine(xz, 1.0, 0.9);
        float major = gridLine(xz, 10.0, 1.45);
        float distFade = 1.0 - smoothstep(18.0, 60.0, length(cameraPosition.xz - xz));
        minor *= distFade;

        float axisX = 1.0 - min(abs(xz.y) / max(fwidth(xz.y) * 1.8, 0.001), 1.0);
        float axisZ = 1.0 - min(abs(xz.x) / max(fwidth(xz.x) * 1.8, 0.001), 1.0);

        vec3 col = mix(uColorMinor, uColorMajor, major);
        float alpha = max(minor * 0.45, major * 0.85);

        if (axisX > 0.01) {
          col = mix(col, vec3(0.92, 0.30, 0.30), axisX * 0.8);
          alpha = max(alpha, axisX * 0.85);
        }
        if (axisZ > 0.01) {
          col = mix(col, vec3(0.24, 0.52, 0.96), axisZ * 0.8);
          alpha = max(alpha, axisZ * 0.85);
        }

        float dist = length(cameraPosition.xz - xz);
        float fade = 1.0 - smoothstep(uFadeDist * 0.35, uFadeDist, dist);
        alpha *= fade;

        if (alpha <= 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
}

async function p3dBoot() {
  if (p3d) {
    p3dResize();
    return;
  }
  const loading = $("#p3dLoading");
  if (loading) loading.classList.remove("hidden");

  try {
    const THREE = await import("three");
    const controlsMod = await import("three/addons/controls/OrbitControls.js");
    const transformMod = await import("three/addons/controls/TransformControls.js");

    const canvas = $("#p3dCanvas");
    if (!canvas) return;

    const isMobilePerf = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "") || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobilePerf, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobilePerf ? 1.15 : 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMobilePerf ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ("toneMapping" in renderer) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xcfe8ff, 150, 620);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.2, 2500);
    camera.position.set(7.5, 6.8, 8.5);

    const orbit = new controlsMod.OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 0.5;
    orbit.maxDistance = 1200;
    orbit.maxPolarAngle = Math.PI / 2 - 0.02;
    orbit.screenSpacePanning = true;
    orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    orbit.target.set(0, 0.5, 0);

    const transform = new transformMod.TransformControls(camera, canvas);
    transform.setSize(1.15);
    transform.addEventListener("dragging-changed", (event) => {
      orbit.enabled = !event.value;
      if (!event.value) p3dPushHistory();
    });
    transform.addEventListener("objectChange", () => {
      if (p3d && p3d.selected) {
        if (p3d.selected.position.y < 0) p3d.selected.position.y = 0;
        p3dSyncInspector();
        if (p3d.boxHelper) p3d.boxHelper.update();
      }
    });
    scene.add(transform);

    // Lighting kiểu Roblox: trời sáng, bóng mềm, màu bão hòa
    scene.background = new THREE.Color(0xbfe3ff);
    const sky = p3dCreateSkyDome(THREE);
    scene.add(sky);
    const hemiLight = new THREE.HemisphereLight(0xdcf1ff, 0x9dbb85, 1.15);
    scene.add(hemiLight);
    const fillLight = new THREE.DirectionalLight(0xe9f4ff, 0.5);
    fillLight.position.set(-14, 16, -12);
    scene.add(fillLight);
    const sun = new THREE.DirectionalLight(0xfff6e2, 1.9);
    sun.position.set(24, 34, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(isMobilePerf ? 1024 : 2048, isMobilePerf ? 1024 : 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 3;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 220;
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);
    scene.add(sun.target);
    const sunOffset = new THREE.Vector3(24, 34, 20);

    // Nền cỏ kiểu Roblox (baseplate) + lưới mờ
    const groundTex = p3dCreateGroundTexture(THREE);
    groundTex.repeat.set(400, 400);
    const floorGeo = new THREE.PlaneGeometry(4000, 4000);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: groundTex,
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.frustumCulled = false;
    scene.add(floor);

    const grid = p3dCreateInfiniteGrid(THREE);
    scene.add(grid);

    const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0x10a37f);
    boxHelper.visible = false;
    scene.add(boxHelper);

    p3d = {
      THREE,
      scene,
      camera,
      renderer,
      orbit,
      transform,
      floor,
      grid,
      boxHelper,
      sky,
      hemiLight,
      fillLight,
      sun,
      dayNight: {
        hour: 10.5,
        enabled: true,
        locked: false,
        speed: 1,
        nightFactor: 0,
        lastLightUpdate: 0
      },
      weather: {
        mode: "sunny", // sunny | cloudy | rain | fog
        rainAudio: false,
        rainParticles: null,
        fogFactor: 0,
        cloudFactor: 0,
        rainFactor: 0
      },
      traffic: {
        timer: 0,
        phase: "nsGreen", // nsGreen | nsYellow | ewGreen | ewYellow
        lastApply: 0
      },
      lastLodTick: 0,
      items: [],
      chunks: new Map(),
      chunkEdits: {},
      streamChunks: true,
      lastChunkKey: "",
      attachPickMode: false,
      selected: null,
      snap: true,
      mode2D: false,
      camMode: "edit",
      history: [],
      historyIndex: -1,
      raycaster: new THREE.Raycaster(),
      pointer: new THREE.Vector2(),
      raf: 0
    };

    global.__RIKA_P3D__ = p3d;
    try { if (global.RikaGraphics && typeof global.RikaGraphics.attach === "function") global.RikaGraphics.attach(p3d); } catch (e) { console.warn("RikaGraphics.attach:", e); }
    p3dSetSnap(true);
    p3dSetCamMode("edit");
    p3dBindViewportPointer(canvas);
    p3dBindRotatedTouch(canvas);
    p3dResize();
    window.addEventListener("resize", () => {
      const tag = document.activeElement?.tagName;
      if ((tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") && $("#planner3dModal")?.contains(document.activeElement)) return;
      p3dSyncModalRotation("planner3dModal");
      p3dResize();
    });

    // Load saved scene or starter template
    const saved = p3dLoadFromStorage();
    if (!saved) {
      p3dLoadTemplate(false);
    }

    let lastLoopTime = performance.now();
    const loop = () => {
      if (!p3d) return;
      p3d.raf = requestAnimationFrame(loop);
      if ($("#planner3dModal")?.classList.contains("hidden")) {
        lastLoopTime = performance.now();
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastLoopTime) / 1000));
      lastLoopTime = now;
      const c3d = global.RikaModules?.character3d;
      if (c3d?.isPlaying?.()) {
        c3d.tick(dt);
      }
      p3dTickBlockPhysics(dt);
      if (p3d.orbit) {
        const isPlaying = !!c3d?.isPlaying?.();
        p3d.orbit.enableDamping = !isPlaying;
        p3d.orbit.update();
      }
      p3dUpdateChunks(p3d.orbit.target.x, p3d.orbit.target.z);
      const sx = Math.round(p3d.orbit.target.x / 100) * 100;
      const sz = Math.round(p3d.orbit.target.z / 100) * 100;
      floor.position.set(sx, 0, sz);
      grid.position.set(sx, 0.008, sz);
      if (p3d.sky?.userData?.update) p3d.sky.userData.update(p3d.dayNight.hour);
      p3dTickDayNight(dt);
      p3dTickWeather(dt);
      p3dTickTrafficLights(dt);
      p3dTickChunkLOD();
      sun.target.position.copy(p3d.orbit.target);
      sun.target.updateMatrixWorld();
      sun.position.copy(p3d.orbit.target).add(sunOffset);
      p3d.sky.position.set(p3d.camera.position.x, 0, p3d.camera.position.z);
      if (p3d.boxHelper && p3d.boxHelper.visible && p3d.selected) {
        p3d.boxHelper.update();
      }
      try { if (global.RikaGraphics && typeof global.RikaGraphics.frame === "function") global.RikaGraphics.frame(p3d, dt); } catch (e) {}
      p3d.renderer.render(p3d.scene, p3d.camera);
    };
    loop();
    global.dispatchEvent(new CustomEvent("rika:planner3d-ready", { detail: p3d }));

    if (loading) loading.classList.add("hidden");
  } catch (err) {
    console.error("Planner 3D error:", err);
    if (loading) loading.textContent = "Không tải được không gian 3D. Kiểm tra kết nối mạng và thử lại.";
  }
}

function p3dResize() {
  if (!p3d) return;
  const canvas = p3d.renderer.domElement;
  const vp = canvas.parentElement;
  const w = Math.max(100, vp?.clientWidth || canvas.clientWidth || 500);
  const h = Math.max(100, vp?.clientHeight || canvas.clientHeight || 400);
  p3d.renderer.setSize(w, h, false);
  p3d.camera.aspect = w / h;
  p3d.camera.updateProjectionMatrix();
}


function p3dSyncModalRotation(modalId) {
  const modal = $("#" + modalId);
  const card = modal?.querySelector(".modal-planner3d");
  if (!card) return;
  const activeTag = document.activeElement?.tagName;
  const isTyping = (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") && modal.contains(document.activeElement);
  if (isTyping) return; // Không xoay/co khung khi bàn phím ảo đang mở

  const isPortrait = window.innerWidth <= 900 && (window.innerHeight > window.innerWidth || (screen.height > screen.width && window.innerWidth <= 540));
  card.classList.toggle("is-css-rotated", isPortrait);
  if (isPortrait) {
    card.style.setProperty("--p3d-rot-w", window.innerHeight + "px");
    card.style.setProperty("--p3d-rot-h", window.innerWidth + "px");
  } else {
    card.style.removeProperty("--p3d-rot-w");
    card.style.removeProperty("--p3d-rot-h");
  }
}

function p3dIsCssRotated() {
  const pCard = $("#planner3dModal .modal-planner3d");
  if (pCard && !$("#planner3dModal")?.classList.contains("hidden")) {
    return pCard.classList.contains("is-css-rotated");
  }
  return window.innerWidth <= 900 && window.innerHeight > window.innerWidth;
}

function p3dSetCamMode(mode) {
  if (!p3d) return;
  p3d.camMode = mode || "edit";
  $$(".p3d-cam-bar .p3d-cam-btn").forEach((b) => {
    b.classList.toggle("is-on", b.dataset.cmode === p3d.camMode);
  });

  const THREE = p3d.THREE;
  p3d.transform.enabled = false;

  if (!p3dIsCssRotated()) {
    p3d.orbit.enabled = true;
    p3d.orbit.enableZoom = true;
    if (p3d.camMode === "edit") {
      p3d.orbit.enableRotate = !p3d.mode2D;
      p3d.orbit.enablePan = true;
      p3d.orbit.mouseButtons.LEFT = null;
      p3d.orbit.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
      p3d.orbit.mouseButtons.RIGHT = p3d.mode2D ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      p3d.orbit.touches.ONE = null;
      p3d.orbit.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    } else if (p3d.camMode === "rotate") {
      p3d.orbit.enableRotate = !p3d.mode2D;
      p3d.orbit.enablePan = true;
      p3d.orbit.mouseButtons.LEFT = p3d.mode2D ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      p3d.orbit.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
      p3d.orbit.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      p3d.orbit.touches.ONE = p3d.mode2D ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
      p3d.orbit.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    } else if (p3d.camMode === "pan") {
      p3d.orbit.enableRotate = !p3d.mode2D;
      p3d.orbit.enablePan = true;
      p3d.orbit.mouseButtons.LEFT = THREE.MOUSE.PAN;
      p3d.orbit.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
      p3d.orbit.mouseButtons.RIGHT = p3d.mode2D ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
      p3d.orbit.touches.ONE = THREE.TOUCH.PAN;
      p3d.orbit.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    }
  }
}

function p3dGetRotatedNDC(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const rw = Math.max(1, rect.width);
  const rh = Math.max(1, rect.height);
  if (p3dIsCssRotated()) {
    return {
      x: ((clientY - rect.top) / rh) * 2 - 1,
      y: ((clientX - rect.left) / rw) * 2 - 1
    };
  }
  return {
    x: ((clientX - rect.left) / rw) * 2 - 1,
    y: -((clientY - rect.top) / rh) * 2 + 1
  };
}


const P3D_CHUNK_SIZE = 32;
const P3D_IS_MOBILE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "") || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
const P3D_CHUNK_RADIUS = P3D_IS_MOBILE ? 1 : 2; // 3x3 trên mobile (FPS cao), 5x5 trên PC
const P3D_WORLD_MAX_CHUNK = 12; // Finite huge open world: -12..12 => 800m x 800m
const P3D_WORLD_BOUND = P3D_WORLD_MAX_CHUNK * P3D_CHUNK_SIZE - 18; // 366m safe playable bound inside mountain ring
const P3D_FULL_WORLD_KEY = "rika_openworld_full_v1";

function p3dGetZoneAt(cx, cz) {
  const ring = Math.max(Math.abs(cx), Math.abs(cz));
  if (ring >= P3D_WORLD_MAX_CHUNK) return { id: "border", name: "Núi biên giới", color: "#78350f" };
  if (ring <= 2 && !(cx >= 2 && cz <= -1 && cz >= -2)) return { id: "downtown", name: "Trung tâm thành phố", color: "#3b82f6" };
  if ((cx >= 2 && cx <= 4 && cz >= -3 && cz <= -1) || (cx <= -2 && cx >= -4 && cz >= 1 && cz <= 3)) {
    return { id: "park", name: "Công viên xanh", color: "#22c55e" };
  }
  if (cx >= 4 && cx <= 7 && cz >= 3 && cz <= 6) return { id: "school", name: "Khu trường học", color: "#f59e0b" };
  if (cx <= -4 && cx >= -7 && cz <= -3 && cz >= -6) return { id: "entertainment", name: "Khu giải trí", color: "#ec4899" };
  if (cx >= 6 && cx <= 10 && cz <= -4 && cz >= -10) return { id: "industrial", name: "Khu công nghiệp", color: "#64748b" };
  if (ring <= 5) return { id: "commercial", name: "Khu thương mại", color: "#06b6d4" };
  if (ring <= 8) return { id: "residential", name: "Khu dân cư", color: "#eab308" };
  if (ring <= 10) return { id: "suburbs", name: "Vùng ngoại ô", color: "#84cc16" };
  return { id: "nature", name: "Vùng thiên nhiên", color: "#15803d" };
}

function p3dChunkHash(cx, cz) {
  let h = (cx * 374761393 + cz * 668265263) ^ 0x5bd1e995;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
}

const P3D_NO_SHADOW_PROPS = new Set([
  "road", "sidewalk", "crosswalk", "side_road", "roundabout", "floor", "grass_block",
  "rug", "flower_bed", "chair", "table", "desk", "lamp", "plant", "shelf", "fridge",
  "toilet", "bed", "wardrobe", "kitchen", "tvstand", "balcony", "window", "utility_pole"
]);

function p3dBuildChunkProp(THREE, type, colorHex, matType, pos, rotY, scl) {
  const obj = p3dBuildMesh(THREE, type, colorHex, matType);
  obj.position.set(pos[0], pos[1], pos[2]);
  obj.rotation.y = rotY || 0;
  if (scl) obj.scale.set(scl[0], scl[1], scl[2]);
  if (P3D_IS_MOBILE || P3D_NO_SHADOW_PROPS.has(type)) {
    const allowShadow = !P3D_NO_SHADOW_PROPS.has(type) && !P3D_IS_MOBILE;
    obj.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = allowShadow;
        c.receiveShadow = !P3D_IS_MOBILE || type === "road" || type === "floor" || type === "grass_block";
      }
    });
  }
  return obj;
}

const P3D_LOD_INTERIOR_TYPES = new Set([
  "sofa", "table", "desk", "chair", "bed", "wardrobe", "tvstand", "fridge", "shelf", "toilet", "lamp", "plant", "rug", "kitchen"
]);

function p3dGenerateChunk(cx, cz) {
  if (!p3d) return null;
  const THREE = p3d.THREE;
  const key = cx + "," + cz;
  const group = new THREE.Group();
  group.name = "chunk_" + key;
  const props = [];
  const edited = new Set(p3d.chunkEdits[key] || []);
  const ox = cx * P3D_CHUNK_SIZE;
  const oz = cz * P3D_CHUNK_SIZE;
  const zone = p3dGetZoneAt(cx, cz);

  const pushProp = (type, color, mat, lx, ly, lz, rotY = 0, scl = [1, 1, 1], extraUd = null) => {
    const idx = props.length;
    if (edited.has(idx)) {
      props.push(null);
      return null;
    }
    const obj = p3dBuildChunkProp(THREE, type, color, mat, [ox + lx, ly, oz + lz], rotY, scl);
    obj.userData.isChunkProp = true;
    obj.userData.chunkKey = key;
    obj.userData.propIdx = idx;
    if (P3D_LOD_INTERIOR_TYPES.has(type)) obj.userData.isLodInterior = true;
    if (extraUd) Object.assign(obj.userData, extraUd);
    group.add(obj);
    props.push(obj);
    return obj;
  };

  // Hệ thống đường bộ 32m liền mạch dọc biên -Z và -X
  for (let rx = -14; rx <= 14; rx += 4) {
    pushProp("road", "#334155", "matte", rx, 0, -14, 0, [1, 1, 1]);
    pushProp("road", "#334155", "matte", -14, 0, rx, Math.PI / 2, [1, 1, 1]);
  }
  for (let sx = -10; sx <= 14; sx += 4) {
    pushProp("sidewalk", "#cbd5e1", "matte", sx, 0, -11.3, 0, [1, 1, 1]);
    pushProp("sidewalk", "#cbd5e1", "matte", -11.3, 0, sx, Math.PI / 2, [1, 1, 1]);
  }
  pushProp("crosswalk", "#f8fafc", "matte", -9.6, 0, -14, Math.PI / 2, [1, 1, 1]);
  pushProp("crosswalk", "#f8fafc", "matte", -14, 0, -9.6, 0, [1, 1, 1]);
  pushProp("traffic_light", "#1e293b", "metal", -11.2, 0, -11.2, 0, [1, 1, 1], { tlAxis: "ns" });
  pushProp("traffic_light", "#1e293b", "metal", -16.8, 0, -11.2, Math.PI / 2, [1, 1, 1], { tlAxis: "ew" });
  pushProp("streetlamp", "#1e293b", "metal", -4, 0, -11.0, 0, [1, 1, 1]);
  pushProp("streetlamp", "#1e293b", "metal", 8, 0, -11.0, 0, [1, 1, 1]);
  pushProp("utility_pole", "#475569", "metal", -11.0, 0, 2, 0, [1, 1, 1]);

  const h = p3dChunkHash(cx, cz);
  const ringDist = Math.max(Math.abs(cx), Math.abs(cz));

  if (zone.id === "border") {
    // Dãy núi đất, vách đá & rừng cây bao quanh khép kín ranh giới 800m x 800m
    const s1 = 1.05 + ((h % 5) * 0.16);
    const s2 = 0.95 + (((h >> 3) % 4) * 0.18);
    pushProp("terrain_ridge", "#78350f", "matte", -8, 0, -8, (h % 6) * 0.5, [1.25, s1, 1.25]);
    pushProp("terrain_ridge", "#654321", "matte", 8, 0, 6, ((h >> 2) % 6) * 0.5, [1.35, s2, 1.35]);
    pushProp("terrain_ridge", "#713f12", "matte", -6, 0, 8, ((h >> 4) % 6) * 0.5, [1.15, s2, 1.15]);
    pushProp("terrain_ridge", "#78350f", "matte", 8, 0, -6, ((h >> 5) % 6) * 0.5, [1.2, s1, 1.2]);
    pushProp("pine_tree", "#15803d", "matte", 0, 0, 0, 0, [1.5, 1.6, 1.5]);
    pushProp("pine_tree", "#166534", "matte", -10, 0, 2, 0, [1.3, 1.4, 1.3]);
  } else if (cx !== 0 || cz !== 0) {
    // Vòng xoay tại một số giao lộ lớn
    if ((Math.abs(cx) === 3 && Math.abs(cz) === 3) || (cx === 0 && Math.abs(cz) === 4)) {
      pushProp("roundabout", "#334155", "matte", 2, 0, 2, 0, [1, 1, 1]);
      pushProp("fountain", "#e2e8f0", "gloss", 2, 0.16, 2, 0, [0.9, 0.9, 0.9]);
    } else if (zone.id === "park" || (zone.id === "nature" && h % 2 === 0)) {
      pushProp("grass_block", "#22c55e", "matte", 2, 0, 2, 0, [16, 0.14, 16]);
      pushProp("pine_tree", "#15803d", "matte", -3, 0, -3, 0, [1.3, 1.3, 1.3]);
      pushProp("pine_tree", "#16a34a", "matte", 7, 0, -2, 0, [1.15, 1.15, 1.15]);
      pushProp("pine_tree", "#15803d", "matte", 6, 0, 7, 0, [1.2, 1.2, 1.2]);
      pushProp("fountain", "#cbd5e1", "gloss", 2, 0.12, 2, 0, [1, 1, 1]);
      pushProp("flower_bed", "#ec4899", "matte", -2.2, 0, 5.8, 0, [1, 1, 1]);
      pushProp("flower_bed", "#ec4899", "matte", 6.2, 0, 5.8, 0, [1, 1, 1]);
      pushProp("bench", "#92400e", "matte", 2, 0, 6.2, 0, [1, 1, 1]);
      pushProp("bus_stop", "#0284c7", "metal", 2, 0, -10.2, 0, [1, 1, 1]);
    } else if (zone.id === "school") {
      // Khu trường học rộng lớn có sân trường, lớp học & bàn ghế
      pushProp("floor", "#fef9c3", "matte", 2, 0, 2, 0, [3.8, 1, 3.0]);
      pushProp("wall", "#fef08a", "matte", 2, 0, -2.5, 0, [3.8, 1.45, 1]);
      pushProp("wall", "#fde047", "matte", -3.7, 0, 2, Math.PI / 2, [3.0, 1.45, 1]);
      pushProp("wall", "#fde047", "matte", 7.7, 0, 2, Math.PI / 2, [3.0, 1.45, 1]);
      pushProp("wall", "#fef08a", "matte", -1.4, 0, 6.5, 0, [1.5, 1.45, 1]);
      pushProp("wall", "#fef08a", "matte", 5.4, 0, 6.5, 0, [1.5, 1.45, 1]);
      pushProp("door", "#b45309", "matte", 2, 0, 6.5, 0, [1.4, 1.4, 1]);
      pushProp("roof", "#dc2626", "matte", 2, 3.7, 2, 0, [3.7, 1.1, 3.0]);
      pushProp("arch", "#f8fafc", "matte", 2, 0, 9.2, 0, [1.5, 1.3, 1]);
      pushProp("desk", "#d4a373", "matte", -0.5, 0.08, 1.2, 0, [1, 1, 1]);
      pushProp("chair", "#3b82f6", "matte", -0.5, 0.08, 2.1, Math.PI, [1, 1, 1]);
      pushProp("desk", "#d4a373", "matte", 3.5, 0.08, 1.2, 0, [1, 1, 1]);
      pushProp("chair", "#3b82f6", "matte", 3.5, 0.08, 2.1, Math.PI, [1, 1, 1]);
      pushProp("signpost", "#eab308", "metal", -4.5, 0, 8.5, 0, [1, 1, 1]);
    } else if (zone.id === "industrial") {
      // Khu công nghiệp: nhà xưởng, thùng hàng, rào chắn, xe tải
      pushProp("floor", "#94a3b8", "matte", 2, 0, 2, 0, [4.2, 1, 3.6]);
      pushProp("wall", "#64748b", "metal", 2, 0, -3.4, 0, [4.2, 1.6, 1]);
      pushProp("wall", "#475569", "metal", -4.3, 0, 2, Math.PI / 2, [3.6, 1.6, 1]);
      pushProp("wall", "#475569", "metal", 8.3, 0, 2, Math.PI / 2, [3.6, 1.6, 1]);
      pushProp("roof", "#334155", "metal", 2, 4.1, 2, 0, [4.1, 0.85, 3.5]);
      pushProp("pillar", "#f59e0b", "metal", 7.2, 0, -2.5, 0, [1.6, 2.2, 1.6]);
      pushProp("crate", "#b45309", "matte", -1.5, 0.08, 2.0, 0, [1.2, 1.2, 1.2]);
      pushProp("crate", "#92400e", "matte", 0.2, 0.08, 2.0, 0.3, [1.1, 1.1, 1.1]);
      pushProp("barrier", "#f97316", "matte", 2, 0, 8.2, 0, [1.3, 1, 1]);
      pushProp("truck", "#f59e0b", "matte", 6.2, 0, 8.6, Math.PI / 2, [1, 1, 1]);
    } else if (zone.id === "entertainment") {
      // Khu giải trí: trung tâm trò chơi neon, đài phun nước & quán cafe
      pushProp("floor", "#1e293b", "gloss", 2, 0, 2, 0, [3.6, 1, 3.2]);
      pushProp("wall", "#312e81", "gloss", 2, 0, -2.8, 0, [3.6, 1.45, 1]);
      pushProp("wall", "#4338ca", "gloss", -3.4, 0, 2, Math.PI / 2, [3.2, 1.45, 1]);
      pushProp("wall", "#4338ca", "gloss", 7.4, 0, 2, Math.PI / 2, [3.2, 1.45, 1]);
      pushProp("door", "#ec4899", "neon", 2, 0, 6.8, 0, [1.4, 1.4, 1]);
      pushProp("shop_awning", "#a855f7", "neon", 2, 2.9, 7.4, 0, [1.9, 1, 1]);
      pushProp("roof", "#1e1b4b", "gloss", 2, 3.7, 2, 0, [3.5, 1.1, 3.1]);
      pushProp("fountain", "#ec4899", "neon", 9.6, 0, 4.0, 0, [0.85, 0.85, 0.85]);
      pushProp("lamp", "#22d3ee", "neon", -2.2, 0.08, 0, 0, [1, 1, 1]);
      pushProp("sofa", "#ec4899", "matte", 2.0, 0.08, 1.8, Math.PI, [1, 1, 1]);
    } else if (zone.id === "commercial" || (zone.id === "downtown" && h % 2 === 1)) {
      // Khu thương mại / Cửa hàng rộng rãi có mái hiên, nội thất & bàn ghế
      pushProp("floor", "#f1f5f9", "matte", 2, 0, 2, 0, [3.2, 1, 2.8]);
      pushProp("wall", "#e2e8f0", "matte", 2, 0, -2.2, 0, [3.2, 1.35, 1]);
      pushProp("wall", "#cbd5e1", "matte", -2.8, 0, 2, Math.PI / 2, [2.8, 1.35, 1]);
      pushProp("wall", "#cbd5e1", "matte", 6.8, 0, 2, Math.PI / 2, [2.8, 1.35, 1]);
      pushProp("wall", "#e2e8f0", "matte", -0.85, 0, 6.2, 0, [1.3, 1.35, 1]);
      pushProp("wall", "#e2e8f0", "matte", 4.85, 0, 6.2, 0, [1.3, 1.35, 1]);
      pushProp("door", "#0369a1", "matte", 2, 0, 6.2, 0, [1.3, 1.35, 1]);
      pushProp("window", "#93c5fd", "glass", -0.8, 1.05, 6.22, 0, [1.5, 1.2, 1]);
      pushProp("window", "#93c5fd", "glass", 4.8, 1.05, 6.22, 0, [1.5, 1.2, 1]);
      pushProp("shop_awning", "#ef4444", "matte", 2, 2.75, 6.8, 0, [1.8, 1, 1]);
      pushProp("roof", "#0f766e", "matte", 2, 3.45, 2, 0, [3.1, 1.15, 2.8]);
      pushProp("kitchen", "#f8fafc", "gloss", 0.5, 0.08, -1.3, 0, [1.2, 1, 1]);
      pushProp("fridge", "#e2e8f0", "gloss", 2.8, 0.08, -1.3, 0, [1, 1, 1]);
      pushProp("shelf", "#a16207", "matte", 5.5, 0.08, -1.3, 0, [1, 1, 1]);
      pushProp("table", "#b07d4f", "matte", -0.6, 0.08, 2.6, 0, [1, 1, 1]);
      pushProp("chair", "#f59e0b", "matte", -1.4, 0.08, 2.6, Math.PI / 2, [1, 1, 1]);
      pushProp("table", "#b07d4f", "matte", 4.4, 0.08, 2.6, 0, [1, 1, 1]);
      pushProp("chair", "#f59e0b", "matte", 5.2, 0.08, 2.6, -Math.PI / 2, [1, 1, 1]);
      pushProp("lamp", "#fde047", "neon", -2.2, 0.08, -1.5, 0, [1, 1, 1]);
      pushProp("bench", "#92400e", "matte", 2, 0, 8.2, 0, [1, 1, 1]);
      pushProp("flower_bed", "#ec4899", "matte", -1.2, 0, 8.2, 0, [1, 1, 1]);
    } else if (zone.id === "suburbs" || zone.id === "nature") {
      // Ngoại ô / Thiên nhiên: nhà vườn thoáng + đường nhánh + cây xanh
      pushProp("side_road", "#475569", "matte", 2, 0, 9.6, 0, [2.2, 1, 1]);
      pushProp("floor", "#e2e8f0", "matte", 2, 0, 1.5, 0, [2.6, 1, 2.4]);
      pushProp("wall", "#fef3c7", "matte", 2, 0, -2.1, 0, [2.6, 1.25, 1]);
      pushProp("wall", "#fde68a", "matte", -1.9, 0, 1.5, Math.PI / 2, [2.4, 1.25, 1]);
      pushProp("wall", "#fde68a", "matte", 5.9, 0, 1.5, Math.PI / 2, [2.4, 1.25, 1]);
      pushProp("door", "#8d5524", "matte", 2, 0, 5.1, 0, [1.2, 1.25, 1]);
      pushProp("roof", "#16a34a", "matte", 2, 3.2, 1.5, 0, [2.6, 1.1, 2.4]);
      pushProp("bed", "#f8fafc", "matte", 4.2, 0.08, -0.5, 0, [1, 1, 1]);
      pushProp("table", "#b07d4f", "matte", 0.2, 0.08, 1.8, 0, [1, 1, 1]);
      pushProp("pine_tree", "#15803d", "matte", -5.5, 0, -3.5, 0, [1.3, 1.4, 1.3]);
      pushProp("pine_tree", "#16a34a", "matte", 9.5, 0, 2.5, 0, [1.25, 1.3, 1.25]);
      pushProp("fence", "#b07d4f", "matte", -2.5, 0, 6.2, 0, [1.2, 1, 1]);
    } else {
      // Khu dân cư & Trung tâm: Nhà cỡ lớn nhiều phòng (phòng khách, ngủ, bếp, vệ sinh, cầu thang, ban công)
      const wallCol = ["#fef3c7", "#e0f2fe", "#fce7f3", "#dcfce7"][(h >> 3) & 3];
      const roofCol = ["#dc2626", "#0284c7", "#7c3aed", "#d97706"][(h >> 5) & 3];
      const style = (h >> 2) % 2;
      pushProp("floor", "#e2e8f0", "matte", 2, 0, 2, 0, [3.4, 1, 3.0]);
      pushProp("wall", wallCol, "matte", 2, 0, -2.5, 0, [3.4, 1.4, 1]);
      pushProp("wall", wallCol, "matte", -3.1, 0, 2, Math.PI / 2, [3.0, 1.4, 1]);
      pushProp("wall", wallCol, "matte", 7.1, 0, 2, Math.PI / 2, [3.0, 1.4, 1]);
      pushProp("wall", wallCol, "matte", -1.0, 0, 6.5, 0, [1.4, 1.4, 1]);
      pushProp("wall", wallCol, "matte", 5.0, 0, 6.5, 0, [1.4, 1.4, 1]);
      pushProp("door", "#8d5524", "matte", 2, 0, 6.5, 0, [1.3, 1.35, 1]);
      pushProp("window", "#93c5fd", "glass", -3.08, 1.1, 1.5, Math.PI / 2, [1.3, 1.15, 1]);
      pushProp("window", "#93c5fd", "glass", 7.08, 1.1, 1.5, Math.PI / 2, [1.3, 1.15, 1]);
      pushProp("window", "#93c5fd", "glass", -1.0, 1.1, 6.52, 0, [1.1, 1.15, 1]);
      pushProp("window", "#93c5fd", "glass", 5.0, 1.1, 6.52, 0, [1.1, 1.15, 1]);
      pushProp("roof", roofCol, "matte", 2, 3.55, 2, 0, [3.3, 1.15, 3.0]);
      if (style === 1) {
        pushProp("balcony", "#e2e8f0", "matte", 2, 2.7, 7.1, 0, [1.5, 1, 1]);
      }
      // Nội thất phòng khách, bếp, phòng ngủ, phòng vệ sinh & cầu thang
      pushProp("rug", "#f43f5e", "matte", -0.2, 0.08, 2.6, 0, [1.1, 1, 1.1]);
      pushProp("sofa", "#3b82f6", "matte", -0.2, 0.08, 3.8, Math.PI, [1, 1, 1]);
      pushProp("table", "#b07d4f", "matte", -0.2, 0.08, 2.3, 0, [1, 1, 1]);
      pushProp("tvstand", "#334155", "gloss", -0.2, 0.08, 0.5, 0, [1, 1, 1]);
      pushProp("lamp", "#fde047", "neon", -2.3, 0.08, 4.8, 0, [1, 1, 1]);
      pushProp("bed", "#f8fafc", "matte", 5.4, 0.08, -0.8, 0, [1, 1, 1]);
      pushProp("wardrobe", "#8d5524", "matte", 6.1, 0.08, 2.6, -Math.PI / 2, [1, 1, 1]);
      pushProp("kitchen", "#e2e8f0", "gloss", -0.6, 0.08, -1.8, 0, [1, 1, 1]);
      pushProp("fridge", "#f1f5f9", "gloss", 1.3, 0.08, -1.8, 0, [1, 1, 1]);
      pushProp("toilet", "#f8fafc", "gloss", 5.9, 0.08, 5.2, -Math.PI / 2, [1, 1, 1]);
      pushProp("stairs", "#cbd5e1", "matte", 3.2, 0.08, 4.4, Math.PI, [0.85, 0.9, 0.9]);
      pushProp("shelf", "#a16207", "matte", -2.6, 0.08, 1.8, Math.PI / 2, [1, 1, 1]);
      pushProp("flower_bed", "#ec4899", "matte", -0.8, 0, 7.9, 0, [1, 1, 1]);
      pushProp("pine_tree", "#15803d", "matte", 10.2, 0, 3, 0, [1.2, 1.2, 1.2]);
      if ((h >> 7) % 4 === 0 && ringDist <= 6) {
        pushProp("car", "#3b82f6", "gloss", -5, 0, -14, Math.PI / 2, [1, 1, 1]);
      }
    }
  }

  p3d.scene.add(group);
  const chunk = { cx, cz, key, group, props, zone };
  p3d.chunks.set(key, chunk);
  return chunk;
}

function p3dUpdateChunks(centerX, centerZ) {
  if (!p3d || !p3d.chunks) return;
  if (!p3d.streamChunks) {
    if (p3d.chunks.size > 0) {
      p3d.chunks.forEach((ch) => {
        p3d.scene.remove(ch.group);
        p3dDisposeObject(ch.group);
      });
      p3d.chunks.clear();
      p3d.lastChunkKey = "";
    }
    return;
  }
  const curCx = Math.round(centerX / P3D_CHUNK_SIZE);
  const curCz = Math.round(centerZ / P3D_CHUNK_SIZE);
  const ck = curCx + "," + curCz;
  if (ck === p3d.lastChunkKey && p3d.chunks.size > 0) return;
  p3d.lastChunkKey = ck;

  for (const [k, ch] of p3d.chunks.entries()) {
    if (Math.max(Math.abs(ch.cx - curCx), Math.abs(ch.cz - curCz)) > P3D_CHUNK_RADIUS + 1) {
      p3d.scene.remove(ch.group);
      p3dDisposeObject(ch.group);
      p3d.chunks.delete(k);
    }
  }

  for (let dx = -P3D_CHUNK_RADIUS; dx <= P3D_CHUNK_RADIUS; dx++) {
    for (let dz = -P3D_CHUNK_RADIUS; dz <= P3D_CHUNK_RADIUS; dz++) {
      const ncx = curCx + dx;
      const ncz = curCz + dz;
      if (Math.abs(ncx) > P3D_WORLD_MAX_CHUNK || Math.abs(ncz) > P3D_WORLD_MAX_CHUNK) continue;
      const nk = ncx + "," + ncz;
      if (!p3d.chunks.has(nk)) p3dGenerateChunk(ncx, ncz);
    }
  }

  const statsEl = $("#p3dWorldStats");
  if (statsEl) {
    statsEl.textContent = `Khu vực (${curCx}, ${curCz}) • ${p3d.chunks.size} chunk • ${p3d.items.length} khối lưu`;
  }
}

function p3dPromoteChunkProp(prop) {
  if (!p3d || !prop || !prop.userData?.isChunkProp) return prop;
  const { chunkKey, propIdx, type, color, matType } = prop.userData;
  const ch = p3d.chunks.get(chunkKey);
  if (ch && ch.props[propIdx] === prop) { ch.props[propIdx] = null; ch.collidersDirty = true; }
  p3d.chunkEdits[chunkKey] = p3d.chunkEdits[chunkKey] || [];
  if (!p3d.chunkEdits[chunkKey].includes(propIdx)) p3d.chunkEdits[chunkKey].push(propIdx);

  const wp = new p3d.THREE.Vector3();
  const wq = new p3d.THREE.Quaternion();
  const ws = new p3d.THREE.Vector3();
  prop.getWorldPosition(wp);
  prop.getWorldQuaternion(wq);
  prop.getWorldScale(ws);
  if (prop.parent) prop.parent.remove(prop);
  p3dDisposeObject(prop);

  const real = p3dAddItem(type, color, matType, [wp.x, wp.y, wp.z], 0, [ws.x, ws.y, ws.z], true);
  if (real) {
    real.quaternion.copy(wq);
    real.updateMatrixWorld(true);
    p3dPushHistory();
  }
  return real;
}

function p3dLerpColorHex(c1, c2, t) {
  const r1 = (c1 >> 16) & 255, g1 = (c1 >> 8) & 255, b1 = c1 & 255;
  const r2 = (c2 >> 16) & 255, g2 = (c2 >> 8) & 255, b2 = c2 & 255;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}

function p3dTickDayNight(dt) {
  if (!p3d || !p3d.dayNight) return;
  const dn = p3d.dayNight;
  if (dn.enabled && !dn.locked) {
    dn.hour = (dn.hour + dt * (dn.speed * 0.055)) % 24;
  }
  const h = dn.hour;
  const angle = ((h - 6) / 24) * Math.PI * 2;
  const sunY = Math.sin(angle);
  const sunX = Math.cos(angle);
  const tx = p3d.orbit.target.x;
  const tz = p3d.orbit.target.z;

  if (p3d.sun) {
    const dist = 28;
    p3d.sun.position.set(tx + sunX * dist, Math.max(4, sunY * dist), tz + 10);
  }

  let skyCol = 0xdbeafe, fogCol = 0xeef4fb, sunCol = 0xffffff;
  let sunInt = 1.5, hemiInt = 1.65, fillInt = 0.72, nightFactor = 0;

  if (h >= 7.5 && h < 17) {
    skyCol = 0xdbeafe; fogCol = 0xeef4fb; sunCol = 0xfffbeb;
    sunInt = 1.5; hemiInt = 1.65; fillInt = 0.72; nightFactor = 0;
  } else if (h >= 17 && h < 19.5) {
    const t = (h - 17) / 2.5;
    if (t < 0.5) {
      const k = t * 2;
      skyCol = p3dLerpColorHex(0xdbeafe, 0xfb923c, k);
      fogCol = p3dLerpColorHex(0xeef4fb, 0xfdba74, k);
      sunCol = p3dLerpColorHex(0xfffbeb, 0xf97316, k);
      sunInt = 1.5 - k * 0.55; hemiInt = 1.65 - k * 0.55; fillInt = 0.72 - k * 0.25;
      nightFactor = k * 0.4;
    } else {
      const k = (t - 0.5) * 2;
      skyCol = p3dLerpColorHex(0xfb923c, 0x0f172a, k);
      fogCol = p3dLerpColorHex(0xfdba74, 0x1e293b, k);
      sunCol = p3dLerpColorHex(0xf97316, 0x64748b, k);
      sunInt = 0.95 - k * 0.7; hemiInt = 1.1 - k * 0.65; fillInt = 0.47 - k * 0.25;
      nightFactor = 0.4 + k * 0.6;
    }
  } else if (h >= 5 && h < 7.5) {
    const t = (h - 5) / 2.5;
    if (t < 0.5) {
      const k = t * 2;
      skyCol = p3dLerpColorHex(0x0f172a, 0xfda4af, k);
      fogCol = p3dLerpColorHex(0x1e293b, 0xfecdd3, k);
      sunCol = p3dLerpColorHex(0x64748b, 0xfbbf24, k);
      sunInt = 0.25 + k * 0.65; hemiInt = 0.45 + k * 0.6; fillInt = 0.22 + k * 0.25;
      nightFactor = 1.0 - k * 0.55;
    } else {
      const k = (t - 0.5) * 2;
      skyCol = p3dLerpColorHex(0xfda4af, 0xdbeafe, k);
      fogCol = p3dLerpColorHex(0xfecdd3, 0xeef4fb, k);
      sunCol = p3dLerpColorHex(0xfbbf24, 0xfffbeb, k);
      sunInt = 0.9 + k * 0.6; hemiInt = 1.05 + k * 0.6; fillInt = 0.47 + k * 0.25;
      nightFactor = 0.45 * (1 - k);
    }
  } else {
    skyCol = 0x0b1120; fogCol = 0x111827; sunCol = 0x93c5fd;
    sunInt = 0.28; hemiInt = 0.52; fillInt = 0.24; nightFactor = 1.0;
  }

  dn.nightFactor = nightFactor;
  if (p3d.scene.background && p3d.scene.background.setHex) p3d.scene.background.setHex(skyCol);
  if (p3d.scene.fog && p3d.scene.fog.color) p3d.scene.fog.color.setHex(fogCol);
  if (p3d.sun) { p3d.sun.color.setHex(sunCol); p3d.sun.intensity = sunInt; }
  if (p3d.hemiLight) p3d.hemiLight.intensity = hemiInt;
  if (p3d.fillLight) p3d.fillLight.intensity = fillInt;

  const now = performance.now();
  if (now - dn.lastLightUpdate > 240) {
    dn.lastLightUpdate = now;
    const lampGlow = nightFactor > 0.3 ? Math.min(1.4, (nightFactor - 0.2) * 1.6) : 0.05;
    const winGlow = nightFactor > 0.35 ? Math.min(0.85, (nightFactor - 0.3) * 1.2) : 0.0;
    const applyGlow = (obj) => {
      const t = obj?.userData?.type;
      if (!t) return;
      if (t === "streetlamp" || t === "lamp") {
        obj.traverse((ch) => {
          if (ch.isMesh && ch.material && ch.material.emissiveIntensity !== undefined) {
            if (ch.material.emissive && ch.material.emissive.getHex() !== 0) {
              ch.material.emissiveIntensity = lampGlow;
            }
          }
        });
      } else if (t === "window") {
        obj.traverse((ch) => {
          if (ch.isMesh && ch.material && ch.material.transparent) {
            ch.material.emissive = ch.material.emissive || new p3d.THREE.Color(0xfef08a);
            ch.material.emissive.setHex(winGlow > 0.05 ? 0xfde047 : 0x000000);
            ch.material.emissiveIntensity = winGlow;
          }
        });
      }
    };
    p3d.items.forEach(applyGlow);
    p3d.chunks.forEach((ch) => { if (ch && ch.props) ch.props.forEach(applyGlow); });
  }
}

function p3dGetTrafficSignal(axis) {
  const ph = p3d?.traffic?.phase || "nsGreen";
  if (axis === "ew") {
    return ph === "ewGreen" ? "green" : ph === "ewYellow" ? "yellow" : "red";
  }
  return ph === "nsGreen" ? "green" : ph === "nsYellow" ? "yellow" : "red";
}

function p3dTickTrafficLights(dt) {
  if (!p3d || !p3d.traffic) return;
  const tr = p3d.traffic;
  tr.timer += dt;
  const dur = tr.phase.endsWith("Green") ? 8.0 : 2.4;
  if (tr.timer >= dur) {
    tr.timer = 0;
    if (tr.phase === "nsGreen") tr.phase = "nsYellow";
    else if (tr.phase === "nsYellow") tr.phase = "ewGreen";
    else if (tr.phase === "ewGreen") tr.phase = "ewYellow";
    else tr.phase = "nsGreen";
  }
  const now = performance.now();
  if (now - tr.lastApply < 220) return;
  tr.lastApply = now;
  const applyTL = (obj) => {
    if (!obj || obj.userData?.type !== "traffic_light") return;
    const sig = p3dGetTrafficSignal(obj.userData.tlAxis || "ns");
    const r = obj.getObjectByName("tl_red");
    const y = obj.getObjectByName("tl_yel");
    const g = obj.getObjectByName("tl_grn");
    if (r && r.material) r.material.emissiveIntensity = sig === "red" ? 1.2 : 0.08;
    if (y && y.material) y.material.emissiveIntensity = sig === "yellow" ? 1.2 : 0.08;
    if (g && g.material) g.material.emissiveIntensity = sig === "green" ? 1.2 : 0.08;
  };
  p3d.items.forEach(applyTL);
  p3d.chunks.forEach((ch) => { if (ch && ch.props) ch.props.forEach(applyTL); });
}

function p3dEnsureRainSystem() {
  if (!p3d || !p3d.THREE) return null;
  if (p3d.weather.rainParticles) return p3d.weather.rainParticles;
  const THREE = p3d.THREE;
  const count = 900;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 46;
    pos[i * 3 + 1] = Math.random() * 20;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 46;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xbae6fd,
    size: 0.16,
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.visible = false;
  pts.frustumCulled = false;
  p3d.scene.add(pts);
  p3d.weather.rainParticles = pts;
  return pts;
}

let p3dRainAudio = { ctx: null, node: null, gain: null };
function p3dSetRainAudio(on) {
  try {
    if (!on) {
      if (p3dRainAudio.gain && p3dRainAudio.ctx) {
        p3dRainAudio.gain.gain.setTargetAtTime(0.0001, p3dRainAudio.ctx.currentTime, 0.2);
      }
      return;
    }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    if (!p3dRainAudio.ctx) p3dRainAudio.ctx = new AC();
    if (p3dRainAudio.ctx.state === "suspended") p3dRainAudio.ctx.resume().catch(() => {});
    if (!p3dRainAudio.node) {
      const ctx = p3dRainAudio.ctx;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
      const srcNode = ctx.createBufferSource();
      srcNode.buffer = buf;
      srcNode.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 950;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      srcNode.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      srcNode.start();
      p3dRainAudio.node = srcNode;
      p3dRainAudio.gain = gain;
    }
    p3dRainAudio.gain.gain.setTargetAtTime(0.045, p3dRainAudio.ctx.currentTime, 0.25);
  } catch {}
}

function p3dSetWeather(mode, rainAudio) {
  if (!p3d || !p3d.weather) return;
  if (mode) p3d.weather.mode = mode;
  if (typeof rainAudio === "boolean") p3d.weather.rainAudio = rainAudio;
  p3dSetRainAudio(p3d.weather.mode === "rain" && p3d.weather.rainAudio);
}

function p3dTickWeather(dt) {
  if (!p3d || !p3d.weather) return;
  const w = p3d.weather;
  const k = 1 - Math.exp(-2.5 * dt);
  const tFog = w.mode === "fog" ? 1 : w.mode === "rain" ? 0.55 : w.mode === "cloudy" ? 0.2 : 0;
  const tRain = w.mode === "rain" ? 1 : 0;
  const tCloud = w.mode === "cloudy" || w.mode === "rain" ? 1 : 0;
  w.fogFactor += (tFog - w.fogFactor) * k;
  w.rainFactor += (tRain - w.rainFactor) * k;
  w.cloudFactor += (tCloud - w.cloudFactor) * k;

  if (p3d.scene.fog) {
    p3d.scene.fog.near = 80 - w.fogFactor * 64; // 80 -> 16
    p3d.scene.fog.far = 175 - w.fogFactor * 108; // 175 -> 67
  }
  if (p3d.sun) p3d.sun.intensity *= Math.max(0.45, 1 - w.cloudFactor * 0.42);
  if (p3d.hemiLight) p3d.hemiLight.intensity *= Math.max(0.65, 1 - w.cloudFactor * 0.24);

  if (w.rainFactor > 0.04) {
    const pts = p3dEnsureRainSystem();
    if (pts) {
      pts.visible = true;
      pts.material.opacity = 0.62 * w.rainFactor;
      const tx = p3d.orbit.target.x;
      const tz = p3d.orbit.target.z;
      pts.position.set(tx, 0, tz);
      const arr = pts.geometry.attributes.position.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 24;
        if (arr[i] < 0) arr[i] = 19 + Math.random() * 2;
      }
      pts.geometry.attributes.position.needsUpdate = true;
    }
  } else if (w.rainParticles) {
    w.rainParticles.visible = false;
  }
}

function p3dTickChunkLOD() {
  if (!p3d || !p3d.chunks) return;
  const now = performance.now();
  const tickMs = (p3d.gfx && p3d.gfx.lodTickMs) || 180;
  if (now - p3d.lastLodTick < tickMs) return;
  p3d.lastLodTick = now;
  // Đo theo vị trí camera để LOD ổn định khi xoay cận cảnh, tránh nhấp nháy.
  const cam = p3d.camera;
  const tx = cam ? cam.position.x : p3d.orbit.target.x;
  const tz = cam ? cam.position.z : p3d.orbit.target.z;
  const LEVELS = { NEAR: 28.8, FAR: 48 };
  const nearSq = LEVELS.NEAR * LEVELS.NEAR;
  const farSq = LEVELS.FAR * LEVELS.FAR;
  const level = p3dGetGfxLevel();
  const decoSq = level === "low" ? 20 * 20 : level === "high" ? 62 * 62 : 38 * 38;
  p3d.chunks.forEach((ch) => {
    if (!ch || !ch.props) return;
    for (const obj of ch.props) {
      if (!obj || !obj.userData) continue;
      const dx = obj.position.x - tx;
      const dz = obj.position.z - tz;
      const d2 = dx * dx + dz * dz;
      if (obj.userData.isLodInterior) {
        // Hysteresis: chỉ bật khi lại gần (NEAR), chỉ tắt khi đã đi xa (FAR).
        if (obj.visible) {
          if (d2 > farSq) obj.visible = false;
        } else if (d2 < nearSq) {
          obj.visible = true;
        }
      } else if (obj.userData.isDeco) {
        obj.visible = d2 <= decoSq;
      }
    }
  });
}

function p3dSaveFullWorld(extraState) {
  if (!p3d) return { ok: false, error: "Chưa khởi tạo không gian 3D." };
  try {
    const payload = {
      version: 1,
      savedAt: Date.now(),
      studio: JSON.parse(p3dSerialize()),
      chunkEdits: p3d.chunkEdits || {},
      dayNight: {
        hour: p3d.dayNight?.hour ?? 10.5,
        enabled: !!p3d.dayNight?.enabled,
        locked: !!p3d.dayNight?.locked,
        speed: p3d.dayNight?.speed || 1
      },
      weather: {
        mode: p3d.weather?.mode || "sunny",
        rainAudio: !!p3d.weather?.rainAudio
      },
      gameplay: extraState || null
    };
    localStorage.setItem(P3D_FULL_WORLD_KEY, JSON.stringify(payload));
    return { ok: true, savedAt: payload.savedAt };
  } catch (err) {
    return { ok: false, error: String(err?.message || "Lỗi bộ nhớ trình duyệt") };
  }
}

function p3dLoadFullWorld() {
  try {
    const raw = localStorage.getItem(P3D_FULL_WORLD_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.studio) return null;
    if (p3d) {
      if (data.chunkEdits) p3d.chunkEdits = data.chunkEdits;
      if (data.dayNight && p3d.dayNight) Object.assign(p3d.dayNight, data.dayNight);
      if (data.weather) p3dSetWeather(data.weather.mode, !!data.weather.rainAudio);
    }
    return data;
  } catch {
    return null;
  }
}

function p3dSetPlayModeVisibility(isPlaying) {
  const modal = $("#planner3dModal");
  if (modal) modal.classList.toggle("is-play-mode", !!isPlaying);
  if (isPlaying) {
    $("#p3dAiPanel")?.classList.add("hidden");
  }
  if (!p3d) return;
  for (const it of p3d.items) {
    if (it?.userData?.type === "invisible_block") {
      it.visible = !isPlaying;
    }
  }
  if (p3d.boxHelper && isPlaying) p3d.boxHelper.visible = false;
  if (p3d.transform && isPlaying) p3d.transform.detach();
  requestAnimationFrame(p3dResize);
}

// ===================================================================
// PHYSICS, COMPOSITE/OBB COLLIDERS, GRAVITY & PARENT-CHILD ATTACHMENT
// ===================================================================
function p3dPushOBB(out, item, type, cx, cz, hx, hz, minY, maxY, yaw) {
  out.push({
    item,
    type,
    cx,
    cz,
    hx: Math.max(0.05, hx),
    hz: Math.max(0.05, hz),
    cos: Math.cos(yaw || 0),
    sin: Math.sin(yaw || 0),
    minY,
    maxY
  });
}

function p3dGetItemColliders(item, out) {
  if (!p3d || !item) return;
  const ud = item.userData || {};
  const t = ud.type || "box";
  if (t !== "invisible_block" && !item.visible) return;
  if (ud.hasCollision === false) return;
  if (t === "sit_block" || t === "interior_seat_block") return;

  item.updateMatrixWorld(true);
  const wp = new p3d.THREE.Vector3();
  const ws = new p3d.THREE.Vector3();
  const wq = new p3d.THREE.Quaternion();
  item.getWorldPosition(wp);
  item.getWorldScale(ws);
  item.getWorldQuaternion(wq);
  const euler = new p3d.THREE.Euler().setFromQuaternion(wq, "YXZ");
  const yaw = euler.y;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const toW = (lx, lz) => [wp.x + lx * cos + lz * sin, wp.z - lx * sin + lz * cos];

  if (t === "arch") {
    const [lx1, lz1] = toW(-0.65 * ws.x, 0);
    p3dPushOBB(out, item, t, lx1, lz1, 0.18 * ws.x, 0.2 * ws.z, wp.y, wp.y + 1.8 * ws.y, yaw);
    const [lx2, lz2] = toW(0.65 * ws.x, 0);
    p3dPushOBB(out, item, t, lx2, lz2, 0.18 * ws.x, 0.2 * ws.z, wp.y, wp.y + 1.8 * ws.y, yaw);
    p3dPushOBB(out, item, t, wp.x, wp.z, 0.82 * ws.x, 0.2 * ws.z, wp.y + 1.78 * ws.y, wp.y + 2.13 * ws.y, yaw);
    return;
  }

  if (t === "stairs") {
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * 0.25 * ws.y;
      const [sx, sz] = toW(0, (-0.875 + i * 0.35) * ws.z);
      p3dPushOBB(out, item, t, sx, sz, 0.6 * ws.x, 0.18 * ws.z, wp.y, wp.y + h, yaw);
    }
    return;
  }

  if (t === "door") {
    const [lx1, lz1] = toW(-0.5 * ws.x, 0);
    p3dPushOBB(out, item, t, lx1, lz1, 0.06 * ws.x, 0.09 * ws.z, wp.y, wp.y + 2.1 * ws.y, yaw);
    const [lx2, lz2] = toW(0.5 * ws.x, 0);
    p3dPushOBB(out, item, t, lx2, lz2, 0.06 * ws.x, 0.09 * ws.z, wp.y, wp.y + 2.1 * ws.y, yaw);
    const hinge = item.getObjectByName("p3d_door_hinge");
    if (!hinge || Math.abs(hinge.rotation.y) < 0.35) {
      p3dPushOBB(out, item, t, wp.x, wp.z, 0.45 * ws.x, 0.05 * ws.z, wp.y, wp.y + 2.05 * ws.y, yaw);
    }
    return;
  }

  // Standard OBB from P3D_TYPE_METRICS when near upright, else world AABB
  const m = P3D_TYPE_METRICS[t];
  if (m && Math.abs(euler.x) < 0.12 && Math.abs(euler.z) < 0.12) {
    p3dPushOBB(out, item, t, wp.x, wp.z, (m.w * ws.x) * 0.5, (m.d * ws.z) * 0.5, wp.y, wp.y + m.h * ws.y, yaw);
    return;
  }

  const box = new p3d.THREE.Box3().setFromObject(item);
  if (!box.isEmpty()) {
    p3dPushOBB(
      out,
      item,
      t,
      (box.min.x + box.max.x) * 0.5,
      (box.min.z + box.max.z) * 0.5,
      (box.max.x - box.min.x) * 0.5,
      (box.max.z - box.min.z) * 0.5,
      box.min.y,
      box.max.y,
      0
    );
  }
}

function p3dGetChunkCollidersCached(ch) {
  if (!ch) return [];
  if (!ch.colliders || ch.collidersDirty) {
    const out = [];
    const doors = [];
    for (const prop of ch.props) {
      if (!prop) continue;
      if (prop.userData?.type === "door") {
        doors.push(prop);
      } else {
        p3dGetItemColliders(prop, out);
      }
    }
    ch.colliders = out;
    ch.doors = doors;
    ch.collidersDirty = false;
  }
  return ch.colliders;
}

function p3dGetLocalColliders(x, z, excludeSet) {
  if (!p3d) return [];
  const out = [];
  for (const it of p3d.items) {
    if (!it || (excludeSet && excludeSet.has(it))) continue;
    const dx = it.position.x - x;
    const dz = it.position.z - z;
    if (dx * dx + dz * dz > 26 * 26) continue;
    p3dGetItemColliders(it, out);
  }
  if (p3d.chunks) {
    const cx = Math.round(x / P3D_CHUNK_SIZE);
    const cz = Math.round(z / P3D_CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = p3d.chunks.get((cx + dx) + "," + (cz + dz));
        if (!ch) continue;
        const cached = p3dGetChunkCollidersCached(ch);
        for (let i = 0; i < cached.length; i++) {
          const c = cached[i];
          if (excludeSet && excludeSet.has(c.item)) continue;
          if (Math.abs(c.cx - x) > 12 || Math.abs(c.cz - z) > 12) continue;
          out.push(c);
        }
        if (ch.doors && ch.doors.length) {
          for (const d of ch.doors) {
            if (!d || (excludeSet && excludeSet.has(d))) continue;
            if (Math.abs(d.position.x - x) < 6 && Math.abs(d.position.z - z) < 6) {
              p3dGetItemColliders(d, out);
            }
          }
        }
      }
    }
  }
  return out;
}

function p3dGetAllColliders(excludeSet) {
  if (!p3d) return [];
  const tx = p3d.orbit?.target?.x || 0;
  const tz = p3d.orbit?.target?.z || 0;
  return p3dGetLocalColliders(tx, tz, excludeSet);
}

function p3dTestCircleOBB(x, z, r, obb) {
  const dx = x - obb.cx;
  const dz = z - obb.cz;
  const lx = dx * obb.cos - dz * obb.sin;
  const lz = dx * obb.sin + dz * obb.cos;
  const clx = Math.max(-obb.hx, Math.min(obb.hx, lx));
  const clz = Math.max(-obb.hz, Math.min(obb.hz, lz));
  const rx = lx - clx;
  const rz = lz - clz;
  const d2 = rx * rx + rz * rz;
  if (d2 >= r * r) return null;

  let pushLx = 0, pushLz = 0;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const pen = r - d;
    pushLx = (rx / d) * pen;
    pushLz = (rz / d) * pen;
  } else {
    const px = obb.hx - Math.abs(lx);
    const pz = obb.hz - Math.abs(lz);
    if (px < pz) pushLx = (lx >= 0 ? 1 : -1) * (px + r);
    else pushLz = (lz >= 0 ? 1 : -1) * (pz + r);
  }
  return {
    nx: pushLx * obb.cos + pushLz * obb.sin,
    nz: -pushLx * obb.sin + pushLz * obb.cos
  };
}

function p3dResolveEntityMovement(nextX, nextZ, curY, radius, height, stepUp, excludeSet) {
  const colliders = p3dGetLocalColliders(nextX, nextZ, excludeSet);
  let x = nextX;
  let z = nextZ;

  // Iterative circle-vs-OBB pushout for smooth sliding along rotated walls/objects
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (P3D_FLAT_TYPES.has(c.type)) continue;
      if (c.maxY <= curY + stepUp || c.minY >= curY + height - 0.15) continue;
      const hit = p3dTestCircleOBB(x, z, radius, c);
      if (hit) {
        x += hit.nx;
        z += hit.nz;
      }
    }
  }

  // Ranh giới khép kín của thế giới mở
  const maxB = P3D_WORLD_BOUND - Math.max(0.4, radius);
  if (x > maxB) x = maxB;
  if (x < -maxB) x = -maxB;
  if (z > maxB) z = maxB;
  if (z < -maxB) z = -maxB;

  let groundY = 0;
  for (const c of colliders) {
    if (c.maxY <= curY + stepUp && p3dTestCircleOBB(x, z, radius * 0.85, c)) {
      if (c.maxY > groundY) groundY = c.maxY;
    }
  }
  return { x, z, groundY };
}

function p3dWakeBlocksAbove(refBox) {
  if (!p3d) return;
  for (const it of p3d.items) {
    if (!it || !it.userData?.physicsEnabled) continue;
    if (!refBox) {
      it.userData.sleeping = false;
      continue;
    }
    const b = p3dGetWorldBox(it);
    if (b && b.min.y >= refBox.max.y - 0.25 && b.min.x <= refBox.max.x + 0.2 && b.max.x >= refBox.min.x - 0.2 && b.min.z <= refBox.max.z + 0.2 && b.max.z >= refBox.min.z - 0.2) {
      it.userData.sleeping = false;
    }
  }
}

function p3dTickBlockPhysics(dt) {
  if (!p3d || !p3d.items.length) return;
  const physItems = p3d.items.filter((it) => it && it.userData?.physicsEnabled && !it.userData.parentId && !it.userData.locked);
  if (!physItems.length) return;

  for (const it of physItems) {
    if (it.userData.sleeping) continue;
    const myBox = p3dGetWorldBox(it);
    if (!myBox || myBox.isEmpty()) continue;

    let supportY = 0;
    const eps = 0.03;
    for (const other of p3d.items) {
      if (!other || other === it || other.parent === it) continue;
      if (other.userData?.hasCollision === false) continue;
      const ob = p3dGetWorldBox(other);
      if (!ob || ob.isEmpty()) continue;
      if (ob.max.y <= myBox.min.y + 0.08 &&
          myBox.min.x < ob.max.x - eps && myBox.max.x > ob.min.x + eps &&
          myBox.min.z < ob.max.z - eps && myBox.max.z > ob.min.z + eps) {
        if (ob.max.y > supportY) supportY = ob.max.y;
      }
    }
    if (p3d.chunks) {
      for (const ch of p3d.chunks.values()) {
        for (const prop of ch.props) {
          if (!prop || prop.userData?.hasCollision === false) continue;
          const ob = p3dGetWorldBox(prop);
          if (!ob || ob.isEmpty()) continue;
          if (ob.max.y <= myBox.min.y + 0.08 &&
              myBox.min.x < ob.max.x - eps && myBox.max.x > ob.min.x + eps &&
              myBox.min.z < ob.max.z - eps && myBox.max.z > ob.min.z + eps) {
            if (ob.max.y > supportY) supportY = ob.max.y;
          }
        }
      }
    }

    const gap = myBox.min.y - supportY;
    if (gap > 0.012) {
      it.userData.velY = Math.max(-36, (it.userData.velY || 0) - 18.0 * dt);
      const dy = it.userData.velY * dt;
      if (myBox.min.y + dy <= supportY + 0.004) {
        it.position.y -= gap;
        if (it.position.y < 0) it.position.y = 0;
        it.userData.velY = 0;
        it.userData.sleeping = true;
      } else {
        it.position.y += dy;
      }
      it.updateMatrixWorld(true);
      if (p3d.selected === it) {
        if (p3d.boxHelper) p3d.boxHelper.setFromObject(it);
        p3dSyncInspector();
      }
    } else {
      if (gap < -0.004) {
        it.position.y -= gap;
        if (it.position.y < 0) it.position.y = 0;
        it.updateMatrixWorld(true);
      }
      it.userData.velY = 0;
      it.userData.sleeping = true;
    }
  }
}

function p3dIsDescendant(node, potentialParent) {
  let cur = node;
  while (cur) {
    if (cur === potentialParent) return true;
    cur = cur.parent;
  }
  return false;
}

function p3dAttachItem(child, parent, face = "top") {
  if (!p3d || !child || !parent || child === parent) return false;
  if (p3dIsDescendant(parent, child)) {
    showToast("Không thể gắn vòng lặp cha-con.");
    return false;
  }
  if (parent.userData?.isChunkProp) parent = p3dPromoteChunkProp(parent);

  if (face !== "custom") {
    const pBox = p3dGetWorldBox(parent);
    const cBox = p3dGetWorldBox(child);
    if (pBox && cBox && !pBox.isEmpty() && !cBox.isEmpty()) {
      const pCen = new p3d.THREE.Vector3();
      const cSize = new p3d.THREE.Vector3();
      pBox.getCenter(pCen);
      cBox.getSize(cSize);
      const cOffsetY = child.position.y - cBox.min.y;
      if (face === "top") child.position.set(pCen.x, pBox.max.y + cOffsetY, pCen.z);
      else if (face === "bottom") child.position.set(pCen.x, pBox.min.y - cSize.y + cOffsetY, pCen.z);
      else if (face === "front") child.position.set(pCen.x, pBox.min.y + cOffsetY, pBox.max.z + cSize.z * 0.5);
      else if (face === "back") child.position.set(pCen.x, pBox.min.y + cOffsetY, pBox.min.z - cSize.z * 0.5);
      else if (face === "right") child.position.set(pBox.max.x + cSize.x * 0.5, pBox.min.y + cOffsetY, pCen.z);
      else if (face === "left") child.position.set(pBox.min.x - cSize.x * 0.5, pBox.min.y + cOffsetY, pCen.z);
      child.updateMatrixWorld(true);
    }
  }

  parent.attach(child);
  child.userData.parentId = parent.userData.id;
  child.userData.attachFace = face;
  child.userData.velY = 0;
  child.userData.sleeping = true;
  p3dSelect(child);
  p3dPushHistory();
  showToast(`Đã gắn "${child.userData.name}" vào "${parent.userData.name}"!`);
  return true;
}

function p3dDetachItem(child) {
  if (!p3d || !child || !child.userData?.parentId) return false;
  p3d.scene.attach(child);
  child.userData.parentId = null;
  child.userData.attachFace = "custom";
  child.userData.sleeping = false;
  p3dSelect(child);
  p3dPushHistory();
  showToast(`Đã tháo "${child.userData.name}".`);
  return true;
}

function p3dRaycastItems(ndc) {
  if (!p3d) return [];
  p3d.scene.updateMatrixWorld(true);
  p3d.pointer.set(ndc.x, ndc.y);
  p3d.raycaster.setFromCamera(p3d.pointer, p3d.camera);
  const targets = p3d.items.slice();
  if (p3d.chunks) {
    p3d.chunks.forEach((ch) => { if (ch?.group) targets.push(ch.group); });
  }
  return p3d.raycaster.intersectObjects(targets, true).filter((h) => {
    let o = h.object;
    while (o) {
      if (!o.visible) return false;
      if (o.userData?.isP3DItem) break;
      o = o.parent;
    }
    return !!o;
  });
}

function p3dPickTopObject(hits) {
  if (!hits || !hits.length) return null;
  const resolveRoot = (mesh) => {
    let o = mesh;
    while (o && !o.userData?.isP3DItem) o = o.parent;
    return o;
  };
  const first = resolveRoot(hits[0].object);
  if (!first) return null;
  if (P3D_FLAT_TYPES.has(first.userData?.type) && hits.length > 1) {
    for (let i = 1; i < hits.length; i++) {
      if (hits[i].distance - hits[0].distance > 0.25) break;
      const alt = resolveRoot(hits[i].object);
      if (alt && !P3D_FLAT_TYPES.has(alt.userData?.type)) return alt;
    }
  }
  return first;
}

function p3dBindRotatedTouch(canvas) {
  let prevTouches = [];
  let gestureActive = false;

  const copyTouches = (touchList) =>
    Array.from(touchList).map((t) => ({ id: t.identifier, x: t.clientX, y: t.clientY }));

  canvas.addEventListener("touchstart", (e) => {
    if (!p3d || !p3dIsCssRotated()) return;
    if (p3d.transform.dragging) return;
    gestureActive = true;
    p3d.orbit.enabled = false;
    prevTouches = copyTouches(e.targetTouches);
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if (!p3d || !p3dIsCssRotated()) return;
    const cur = copyTouches(e.targetTouches);
    if (!gestureActive && cur.length > 0 && !p3d.transform.dragging) {
      gestureActive = true;
      prevTouches = cur;
      return;
    }
    if (!gestureActive) return;
    if (p3d.transform.dragging) {
      prevTouches = cur;
      return;
    }
    if (prevTouches.length !== cur.length) {
      prevTouches = cur;
      return;
    }
    const isCharPlaying = !!global.RikaModules?.character3d?.isPlaying?.();
    if (cur.length === 1 && p3d.camMode === "edit" && !isCharPlaying) {
      prevTouches = cur;
      return;
    }

    e.preventDefault();
    const THREE = p3d.THREE;
    const cam = p3d.camera;
    const target = p3d.orbit.target;

    if (cur.length === 1 && prevTouches.length === 1) {
      const dx = cur[0].x - prevTouches[0].x;
      const dy = cur[0].y - prevTouches[0].y;
      const localDx = dy;
      const localDy = -dx;

      if ((p3d.camMode === "rotate" || (p3d.camMode === "edit" && isCharPlaying)) && !p3d.mode2D) {
        const offset = cam.position.clone().sub(target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        const h = Math.max(200, canvas.clientHeight || 360);
        const camSens = (global.RikaGraphics && typeof global.RikaGraphics.getSensitivity === "function") ? global.RikaGraphics.getSensitivity() : 1;
        sph.theta -= (localDx / h) * Math.PI * 1.25 * camSens;
        sph.phi = Math.max(0.08, Math.min(Math.PI / 2 - 0.02, sph.phi - (localDy / h) * Math.PI * 1.05 * camSens));
        offset.setFromSpherical(sph);
        cam.position.copy(target).add(offset);
        cam.lookAt(target);
      } else if (p3d.camMode === "pan") {
        const offset = cam.position.clone().sub(target);
        const dist = offset.length();
        const h = Math.max(200, canvas.clientHeight || 360);
        const panScale = (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) / h;
        const right = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1);
        const panMove = new THREE.Vector3()
          .addScaledVector(right, -localDx * panScale)
          .addScaledVector(up, localDy * panScale);
        cam.position.add(panMove);
        target.add(panMove);
        cam.lookAt(target);
      }
    } else if (cur.length >= 2 && prevTouches.length >= 2) {
      const pmx = (prevTouches[0].x + prevTouches[1].x) * 0.5;
      const pmy = (prevTouches[0].y + prevTouches[1].y) * 0.5;
      const cmx = (cur[0].x + cur[1].x) * 0.5;
      const cmy = (cur[0].y + cur[1].y) * 0.5;

      const localDx = cmy - pmy;
      const localDy = -(cmx - pmx);

      const offset = cam.position.clone().sub(target);
      const dist = offset.length();
      const h = Math.max(200, canvas.clientHeight || 360);
      const panScale = (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) / h;

      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1);
      const panMove = new THREE.Vector3()
        .addScaledVector(right, -localDx * panScale)
        .addScaledVector(up, localDy * panScale);

      cam.position.add(panMove);
      target.add(panMove);

      const prevDist = Math.hypot(prevTouches[0].x - prevTouches[1].x, prevTouches[0].y - prevTouches[1].y);
      const curDist = Math.hypot(cur[0].x - cur[1].x, cur[0].y - cur[1].y);
      if (prevDist > 10 && curDist > 10) {
        const nextDist = Math.max(
          p3d.orbit.minDistance,
          Math.min(p3d.orbit.maxDistance, dist * (prevDist / curDist))
        );
        offset.copy(cam.position).sub(target).setLength(nextDist);
        cam.position.copy(target).add(offset);
      }
      cam.lookAt(target);
    }

    prevTouches = cur;
  }, { passive: false });

  const endTouch = (e) => {
    if (!p3d) return;
    prevTouches = copyTouches(e.targetTouches);
    if (e.targetTouches.length === 0) {
      gestureActive = false;
      if (!p3d.transform.dragging && !p3dIsCssRotated()) p3d.orbit.enabled = true;
    }
  };
  canvas.addEventListener("touchend", endTouch, { passive: true });
  canvas.addEventListener("touchcancel", endTouch, { passive: true });
}

function p3dDistToSeg2D(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function p3dHighlightTransformAxis(activeAxis) {
  if (!p3d || !p3d.transform) return;
  const axUpper = activeAxis ? String(activeAxis).toUpperCase() : null;
  try { p3d.transform.axis = axUpper; } catch {}

  const axisColors = { X: 0xff2a2a, Y: 0x00e640, Z: 0x2277ff };
  const dimFactor = 0.25;

  p3d.transform.traverse((child) => {
    if (!child.material || !child.name) return;
    const n = String(child.name).toUpperCase();
    if (n !== "X" && n !== "Y" && n !== "Z") return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((mat) => {
      if (!mat || !mat.color) return;
      if (mat.userData._p3dOrigHex === undefined) {
        mat.userData._p3dOrigHex = mat.color.getHex();
        mat.userData._p3dOrigOpacity = mat.opacity !== undefined ? mat.opacity : 1;
        mat.userData._p3dOrigDepthTest = mat.depthTest;
      }
      if (!axUpper) {
        mat.color.setHex(mat.userData._p3dOrigHex);
        mat.opacity = mat.userData._p3dOrigOpacity;
        mat.transparent = mat.opacity < 1;
        if (mat.userData._p3dOrigDepthTest !== undefined) mat.depthTest = mat.userData._p3dOrigDepthTest;
        mat.needsUpdate = true;
      } else if (n === axUpper) {
        mat.color.setHex(axisColors[n] || mat.userData._p3dOrigHex);
        mat.opacity = 1;
        mat.transparent = false;
        mat.depthTest = false;
        mat.needsUpdate = true;
      } else {
        mat.color.setHex(mat.userData._p3dOrigHex);
        mat.opacity = Math.min(mat.userData._p3dOrigOpacity, dimFactor);
        mat.transparent = true;
        mat.needsUpdate = true;
      }
    });
  });
}

function p3dHitTestGizmoAxis(ndc) {
  if (!p3d || !p3d.selected || p3d.selected.userData.locked) return null;
  const THREE = p3d.THREE;
  const origin = p3d.selected.position.clone();
  const mode = p3d.transform?.getMode ? p3d.transform.getMode() : "translate";
  const p0 = origin.clone().project(p3d.camera);

  if (mode === "rotate") {
    const eyeDist = origin.distanceTo(p3d.camera.position);
    const sz = typeof p3d.transform.size === "number" ? p3d.transform.size : 1.15;
    const factor = p3d.camera.isOrthographicCamera
      ? ((p3d.camera.top - p3d.camera.bottom) / (p3d.camera.zoom || 1)) * 0.16 * sz
      : eyeDist * Math.min((1.9 * Math.tan((Math.PI * p3d.camera.fov) / 360)) / (p3d.camera.zoom || 1), 7) * (sz / 4);
    const radius = Math.max(0.35, 0.5 * factor);

    const rings = [
      { ax: "x", u: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3(0, 0, 1) },
      { ax: "y", u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 0, 1) },
      { ax: "z", u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0) }
    ];

    let bestAxis = null;
    let bestDist = 0.11;
    const steps = 36;
    rings.forEach((r) => {
      let prev = null;
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const pt = origin.clone()
          .addScaledVector(r.u, Math.cos(ang) * radius)
          .addScaledVector(r.v, Math.sin(ang) * radius)
          .project(p3d.camera);
        if (pt.z < 1 && prev && prev.z < 1) {
          const d = p3dDistToSeg2D(ndc.x, ndc.y, prev.x, prev.y, pt.x, pt.y);
          if (d < bestDist) {
            bestDist = d;
            bestAxis = r.ax;
          }
        }
        prev = pt;
      }
    });
    if (bestAxis) return { axis: bestAxis, vec2D: { x: 1, y: 0 }, gizmoLen: radius };
    return null;
  }

  const distCam = origin.distanceTo(p3d.camera.position);
  const gizmoLen = Math.max(0.5, distCam * 0.16 * 1.15);
  let bestAxis = null;
  let bestDist = 0.16;
  let bestVec = { x: 0, y: 0 };
  const isScaleMode = mode === "scale";
  ["x", "y", "z"].forEach((ax) => {
    const dir = new THREE.Vector3(ax === "x" ? 1 : 0, ax === "y" ? 1 : 0, ax === "z" ? 1 : 0);
    if (isScaleMode) dir.applyQuaternion(p3d.selected.quaternion);
    const p1 = origin.clone().addScaledVector(dir, gizmoLen).project(p3d.camera);
    if (p0.z >= 1 || p1.z >= 1) return;
    const d = p3dDistToSeg2D(ndc.x, ndc.y, p0.x, p0.y, p1.x, p1.y);
    if (d < bestDist) {
      bestDist = d;
      bestAxis = ax;
      bestVec = { x: p1.x - p0.x, y: p1.y - p0.y };
    }
  });
  return bestAxis ? { axis: bestAxis, vec2D: bestVec, gizmoLen } : null;
}

function p3dBindViewportPointer(canvas) {
  let activePointerId = null;
  let downX = 0, downY = 0;
  let dragKind = null; // "axis" | "plane" | "rotate" | "uscale" | null
  let lockedAxis = null;
  let gizmoLen = 1;
  let axisVec2D = { x: 0, y: 0 };
  let startNdc = { x: 0, y: 0 };
  let startObjPos = null;
  let startObjScale = null;
  let startQuat = null;
  let startRotAngle = 0;
  let rotCenterNdc = { x: 0, y: 0 };
  let rotSign = 1;
  let planeOffset = null;
  let dragPlane = null;
  let movedEnough = false;

  const getMode = () => p3d?.transform?.getMode ? p3d.transform.getMode() : "translate";

  const initRotateDrag = (ndc, ax) => {
    const THREE = p3d.THREE;
    lockedAxis = ax || "y";
    p3dHighlightTransformAxis(lockedAxis);
    const origin = p3d.selected.position.clone();
    const p0 = origin.clone().project(p3d.camera);
    rotCenterNdc = { x: p0.x, y: p0.y };
    startRotAngle = Math.atan2(ndc.y - p0.y, ndc.x - p0.x);
    startQuat = p3d.selected.quaternion.clone();
    const axisVec = new THREE.Vector3(
      lockedAxis === "x" ? 1 : 0,
      lockedAxis === "y" ? 1 : 0,
      lockedAxis === "z" ? 1 : 0
    );
    const camToObj = origin.clone().sub(p3d.camera.position);
    rotSign = axisVec.dot(camToObj) < 0 ? 1 : -1;
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (!p3d) return;
    if (activePointerId !== null) return;

    downX = e.clientX;
    downY = e.clientY;
    movedEnough = false;
    dragKind = null;
    lockedAxis = null;

    if (p3d.camMode !== "edit") {
      if (p3dIsCssRotated()) e.stopImmediatePropagation();
      return;
    }

    const ndc = p3dGetRotatedNDC(canvas, e.clientX, e.clientY);
    startNdc = { x: ndc.x, y: ndc.y };
    const THREE = p3d.THREE;

    // 1. Kiểm tra chạm vào thanh/vòng hướng X (đỏ), Y (xanh lá), Z (xanh dương)
    const hitGizmo = p3dHitTestGizmoAxis(ndc);
    if (hitGizmo) {
      activePointerId = e.pointerId;
      p3d.transform.dragging = true;
      lockedAxis = hitGizmo.axis;
      axisVec2D = hitGizmo.vec2D;
      gizmoLen = hitGizmo.gizmoLen;
      startObjPos = p3d.selected.position.clone();
      startObjScale = p3d.selected.scale.clone();
      const m = getMode();
      if (m === "rotate") {
        dragKind = "rotate";
        initRotateDrag(ndc, lockedAxis);
      } else {
        dragKind = "axis";
        p3dHighlightTransformAxis(lockedAxis);
      }
      p3d.orbit.enabled = false;
      e.stopImmediatePropagation();
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      return;
    }

    // 2. Nếu không trúng thanh/vòng hướng, kiểm tra chạm trực tiếp vào khối đang chọn
    p3d.pointer.set(ndc.x, ndc.y);
    p3d.raycaster.setFromCamera(p3d.pointer, p3d.camera);
    const hits = p3d.raycaster.intersectObjects(p3d.items, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj && !obj.userData?.isP3DItem) obj = obj.parent;
      if (obj && obj === p3d.selected && !obj.userData.locked) {
        activePointerId = e.pointerId;
        p3d.transform.dragging = true;
        startObjPos = obj.position.clone();
        startObjScale = obj.scale.clone();
        const m = getMode();
        if (m === "translate") {
          dragKind = "plane";
          dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -startObjPos.y);
          const hitPt = new THREE.Vector3();
          if (p3d.raycaster.ray.intersectPlane(dragPlane, hitPt)) {
            planeOffset = startObjPos.clone().sub(hitPt);
          } else {
            dragKind = null;
          }
        } else if (m === "rotate") {
          dragKind = "rotate";
          initRotateDrag(ndc, "y");
        } else if (m === "scale") {
          dragKind = "uscale";
        }
        p3d.orbit.enabled = false;
        e.stopImmediatePropagation();
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        return;
      }
    }

    if (p3dIsCssRotated()) e.stopImmediatePropagation();
  }, true);

  canvas.addEventListener("pointermove", (e) => {
    if (!p3d) return;
    if (activePointerId === null) {
      if (p3d.camMode === "edit" && p3d.selected && !p3d.selected.userData.locked) {
        const hoverNdc = p3dGetRotatedNDC(canvas, e.clientX, e.clientY);
        const h = p3dHitTestGizmoAxis(hoverNdc);
        p3dHighlightTransformAxis(h ? h.axis : null);
      }
      return;
    }
    if (activePointerId !== e.pointerId || !dragKind || !p3d.selected) return;
    e.stopImmediatePropagation();
    e.preventDefault();

    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) movedEnough = true;
    const ndc = p3dGetRotatedNDC(canvas, e.clientX, e.clientY);
    const obj = p3d.selected;
    const m = getMode();

    if (dragKind === "axis" && lockedAxis) {
      const dNdcX = ndc.x - startNdc.x;
      const dNdcY = ndc.y - startNdc.y;
      const len2 = axisVec2D.x * axisVec2D.x + axisVec2D.y * axisVec2D.y;
      const units = len2 > 1e-4 ? ((dNdcX * axisVec2D.x + dNdcY * axisVec2D.y) / len2) * gizmoLen : 0;

      if (m === "scale") {
        let val = Math.max(0.1, Math.min(20, startObjScale[lockedAxis] + units));
        if (p3d.snap) val = Math.max(0.1, Math.round(val / 0.1) * 0.1);
        obj.scale[lockedAxis] = val;
      } else {
        let val = startObjPos[lockedAxis] + units;
        if (p3d.snap) val = Math.round(val / 0.25) * 0.25;
        if (lockedAxis === "y") val = Math.max(0, val);
        obj.position[lockedAxis] = val;
      }
    } else if (dragKind === "plane" && dragPlane && planeOffset) {
      p3d.pointer.set(ndc.x, ndc.y);
      p3d.raycaster.setFromCamera(p3d.pointer, p3d.camera);
      const hitPt = new p3d.THREE.Vector3();
      if (p3d.raycaster.ray.intersectPlane(dragPlane, hitPt)) {
        let nx = hitPt.x + planeOffset.x;
        let nz = hitPt.z + planeOffset.z;
        if (p3d.snap) {
          nx = Math.round(nx / 0.25) * 0.25;
          nz = Math.round(nz / 0.25) * 0.25;
        }
        obj.position.set(nx, startObjPos.y, nz);
      }
    } else if (dragKind === "rotate" && startQuat) {
      const THREE = p3d.THREE;
      const ax = lockedAxis || "y";
      const curAngle = Math.atan2(ndc.y - rotCenterNdc.y, ndc.x - rotCenterNdc.x);
      let dAngle = curAngle - startRotAngle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      let delta = dAngle * rotSign;
      if (p3d.snap) {
        const step = (15 * Math.PI) / 180;
        delta = Math.round(delta / step) * step;
      }
      const worldAxis = new THREE.Vector3(ax === "x" ? 1 : 0, ax === "y" ? 1 : 0, ax === "z" ? 1 : 0);
      const qDelta = new THREE.Quaternion().setFromAxisAngle(worldAxis, delta);
      obj.quaternion.copy(qDelta).multiply(startQuat);
    } else if (dragKind === "uscale") {
      let f = Math.max(0.2, Math.min(6, 1 + (ndc.y - startNdc.y) * 1.8));
      if (p3d.snap) f = Math.max(0.2, Math.round(f / 0.1) * 0.1);
      obj.scale.set(startObjScale.x * f, startObjScale.y * f, startObjScale.z * f);
    }

    p3dClampToGround(obj);
    if (p3d.boxHelper) p3d.boxHelper.setFromObject(obj);
    p3dSyncInspector();
  }, true);

  const endPointer = (e) => {
    if (!p3d) return;
    if (activePointerId === e.pointerId) {
      e.stopImmediatePropagation();
      activePointerId = null;
      p3d.transform.dragging = false;
      const wasMoved = movedEnough;
      dragKind = null;
      lockedAxis = null;
      p3dHighlightTransformAxis(null);
      if (!p3dIsCssRotated()) p3d.orbit.enabled = true;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
      if (wasMoved) {
        p3dWakeBlocksAbove(null);
        p3dPushHistory();
      }
      return;
    }

    if (p3d.camMode !== "edit") return;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 8) return;

    const ndc = p3dGetRotatedNDC(canvas, e.clientX, e.clientY);
    const hits = p3dRaycastItems(ndc);
    let picked = p3dPickTopObject(hits);
    if (p3d.attachPickMode) {
      p3d.attachPickMode = false;
      const pickBtn = $("#p3dAttachPickBtn");
      if (pickBtn) pickBtn.textContent = "Chọn khối cha";
      if (picked && p3d.selected && picked !== p3d.selected) {
        const face = $("#p3dAttachFace")?.value || "top";
        p3dAttachItem(p3d.selected, picked, face);
      } else {
        showToast("Đã hủy chọn khối cha.");
      }
      return;
    }
    if (picked) {
      if (picked.userData?.isChunkProp) picked = p3dPromoteChunkProp(picked);
      p3dSelect(picked);
      return;
    }
    p3dSelect(null);
  };

  canvas.addEventListener("pointerup", endPointer, true);
  canvas.addEventListener("pointercancel", endPointer, true);
}

function p3dSelect(obj) {
  if (!p3d) return;
  const isPlaying = !!global.RikaModules?.character3d?.isPlaying?.();
  p3d.selected = isPlaying ? null : (obj || null);
  if (obj && !isPlaying) {
    p3d.boxHelper.setFromObject(obj);
    p3d.boxHelper.visible = true;
    if (obj.userData.locked) {
      p3d.transform.detach();
    } else {
      p3d.transform.attach(obj);
    }
  } else {
    p3d.boxHelper.visible = false;
    p3d.transform.detach();
  }
  p3dSyncInspector();
}

function p3dSyncInspector() {
  const noSel = $("#p3dNoSel");
  const selPanel = $("#p3dSelPanel");
  if (!noSel || !selPanel) return;

  if (!p3d || !p3d.selected) {
    noSel.classList.remove("hidden");
    selPanel.classList.add("hidden");
    return;
  }

  noSel.classList.add("hidden");
  selPanel.classList.remove("hidden");

  const obj = p3d.selected;
  $("#p3dSelName").textContent = obj.userData.name || "Khối 3D";
  $("#p3dPosX").value = obj.position.x.toFixed(2);
  $("#p3dPosY").value = obj.position.y.toFixed(2);
  $("#p3dPosZ").value = obj.position.z.toFixed(2);

  const toDeg = (rad) => {
    let d = Math.round(((rad * 180) / Math.PI) % 360);
    return d < 0 ? d + 360 : d;
  };
  const degX = toDeg(obj.rotation.x);
  const degY = toDeg(obj.rotation.y);
  const degZ = toDeg(obj.rotation.z);
  if ($("#p3dRotXRange")) $("#p3dRotXRange").value = degX;
  if ($("#p3dRotXNum")) $("#p3dRotXNum").value = degX;
  if ($("#p3dRotYRange")) $("#p3dRotYRange").value = degY;
  if ($("#p3dRotYNum")) $("#p3dRotYNum").value = degY;
  if ($("#p3dRotZRange")) $("#p3dRotZRange").value = degZ;
  if ($("#p3dRotZNum")) $("#p3dRotZNum").value = degZ;

  $("#p3dSclX").value = obj.scale.x.toFixed(2);
  $("#p3dSclY").value = obj.scale.y.toFixed(2);
  $("#p3dSclZ").value = obj.scale.z.toFixed(2);

  $("#p3dColorPicker").value = obj.userData.color || "#10a37f";
  $$("#p3dMatGrid .p3d-mat-btn").forEach((b) => {
    b.classList.toggle("is-on", b.dataset.mat === (obj.userData.matType || "matte"));
  });

  const lockBtn = $("#p3dLockBtn");
  if (lockBtn) {
    lockBtn.textContent = obj.userData.locked ? "Mở" : "Khóa";
    lockBtn.title = obj.userData.locked ? "Đã khóa (bấm để mở)" : "Khóa vị trí";
  }
  const physCb = $("#p3dOptPhysics");
  if (physCb) {
    physCb.checked = !!obj.userData.physicsEnabled;
    physCb.disabled = !!obj.userData.parentId;
  }
  const colCb = $("#p3dOptCollision");
  if (colCb) colCb.checked = obj.userData.hasCollision !== false;

  const isSeat = obj.userData.type === "sit_block" || obj.userData.type === "interior_seat_block";
  const seatCfg = $("#p3dSeatConfig");
  if (seatCfg) seatCfg.classList.toggle("hidden", !isSeat);
  if (isSeat) {
    if ($("#p3dSeatYaw")) $("#p3dSeatYaw").value = obj.userData.seatYaw || 0;
    if ($("#p3dSeatOffY")) $("#p3dSeatOffY").value = obj.userData.seatOffY || 0;
  }

  const attStat = $("#p3dAttachStatus");
  const detBtn = $("#p3dDetachBtn");
  if (attStat) {
    if (obj.userData.parentId) {
      const parentObj = p3d.items.find((x) => x.userData?.id === obj.userData.parentId);
      attStat.textContent = "Đang gắn vào: " + (parentObj?.userData?.name || obj.userData.parentId);
      if (detBtn) detBtn.classList.remove("hidden");
    } else {
      attStat.textContent = "Chưa gắn vào khối nào";
      if (detBtn) detBtn.classList.add("hidden");
    }
  }
}

function p3dAddItem(type, color, mat, pos = null, rotY = 0, scl = null, skipHistory = false) {
  if (!p3d) return null;
  const info = p3dFindCatalogItem(type);
  const mesh = p3dBuildMesh(p3d.THREE, type, color || info.color, mat || info.mat);

  if (pos) {
    mesh.position.set(pos[0], pos[1], pos[2]);
  } else {
    const tx = p3d.orbit?.target?.x || 0;
    const tz = p3d.orbit?.target?.z || 0;
    const sx = p3d.snap ? Math.round(tx / 0.25) * 0.25 : tx;
    const sz = p3d.snap ? Math.round(tz / 0.25) * 0.25 : tz;
    mesh.position.set(sx, 0, sz);
  }
  mesh.rotation.y = rotY || 0;
  if (scl) mesh.scale.set(scl[0], scl[1], scl[2]);

  p3dClampToGround(mesh);
  if (!pos && p3dHasHorizontalOverlap(mesh)) {
    for (let step = 1; step <= 8; step++) {
      mesh.position.x += step * 0.75;
      if (!p3dHasHorizontalOverlap(mesh)) break;
    }
  }
  p3d.scene.add(mesh);
  p3d.items.push(mesh);

  if (!skipHistory) {
    p3dSelect(mesh);
    p3dPushHistory();
  }
  return mesh;
}

let p3dAnimToken = 0;

function p3dDisposeObject(obj) {
  if (!obj) return;
  const mats = new Set();
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?._p3dShared && typeof child.geometry.dispose === "function") {
      child.geometry.dispose();
    }
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => mats.add(m));
      else mats.add(child.material);
    }
  });
  mats.forEach((m) => {
    if (m && typeof m.dispose === "function") m.dispose();
  });
}

function p3dDeleteSelected() {
  if (!p3d || !p3d.selected) return;
  const target = p3d.selected;
  const delBox = p3dGetWorldBox(target);
  // Detach any attached children safely before deleting parent
  const children = p3d.items.filter((x) => x && x.userData?.parentId === target.userData?.id);
  children.forEach((c) => {
    p3d.scene.attach(c);
    c.userData.parentId = null;
    c.userData.attachFace = "custom";
    c.userData.sleeping = false;
  });
  p3dSelect(null);
  if (target.parent) target.parent.remove(target);
  p3dDisposeObject(target);
  p3d.items = p3d.items.filter((x) => x !== target);
  p3dWakeBlocksAbove(delBox);
  p3dPushHistory();
}

function p3dDuplicateSelected() {
  if (!p3d || !p3d.selected) return;
  const o = p3d.selected;
  p3dAddItem(
    o.userData.type,
    o.userData.color,
    o.userData.matType,
    [o.position.x + 0.6, o.position.y, o.position.z + 0.6],
    o.rotation.y,
    [o.scale.x, o.scale.y, o.scale.z],
    false
  );
  showToast("Đã nhân bản khối.");
}

function p3dSetSnap(on) {
  if (!p3d) return;
  p3d.snap = !!on;
  p3d.transform.setTranslationSnap(on ? 0.25 : null);
  p3d.transform.setRotationSnap(on ? (15 * Math.PI) / 180 : null);
  p3d.transform.setScaleSnap(on ? 0.1 : null);
  $("#p3dSnap")?.classList.toggle("is-on", p3d.snap);
}

function p3dSetViewMode(is2D) {
  if (!p3d) return;
  p3d.mode2D = !!is2D;
  $("#p3dView2D")?.classList.toggle("is-on", is2D);
  $("#p3dView3D")?.classList.toggle("is-on", !is2D);

  if (is2D) {
    p3d.camera.position.set(0, 14, 0.01);
    p3d.orbit.target.set(0, 0, 0);
    if (p3d.camMode === "rotate") p3dSetCamMode("pan");
    else p3dSetCamMode(p3d.camMode);
  } else {
    p3d.camera.position.set(7.5, 6.8, 8.5);
    p3d.orbit.target.set(0, 0.5, 0);
    p3dSetCamMode(p3d.camMode);
  }
  p3d.orbit.update();
}

function p3dSerialize() {
  if (!p3d) return { floorColor: "#e8ecf2", items: [] };
  return {
    floorColor: "#" + p3d.floor.material.color.getHexString(),
    streamChunks: p3d.streamChunks !== false,
    chunkEdits: p3d.chunkEdits || {},
    items: p3d.items.map((o) => ({
      id: o.userData.id,
      type: o.userData.type,
      color: o.userData.color,
      matType: o.userData.matType,
      locked: !!o.userData.locked,
      physicsEnabled: !!o.userData.physicsEnabled,
      hasCollision: o.userData.hasCollision !== false,
      parentId: o.userData.parentId || null,
      attachFace: o.userData.attachFace || "custom",
      seatYaw: o.userData.seatYaw || 0,
      seatOffY: o.userData.seatOffY || 0,
      interState: o.userData.interState || null,
      pos: [+o.position.x.toFixed(3), +o.position.y.toFixed(3), +o.position.z.toFixed(3)],
      rotX: +o.rotation.x.toFixed(4),
      rotY: +o.rotation.y.toFixed(4),
      rotZ: +o.rotation.z.toFixed(4),
      scl: [+o.scale.x.toFixed(3), +o.scale.y.toFixed(3), +o.scale.z.toFixed(3)]
    }))
  };
}

function p3dRestore(snapshot) {
  if (!p3d || !snapshot) return;
  p3dAnimToken++;
  p3dSelect(null);
  p3d.items.forEach((o) => {
    if (o.parent) o.parent.remove(o);
    p3dDisposeObject(o);
  });
  p3d.items = [];

  if (snapshot.floorColor) {
    p3d.floor.material.color.set(snapshot.floorColor);
    const fc = $("#p3dFloorColor");
    if (fc) fc.value = snapshot.floorColor;
  }
  if (typeof snapshot.streamChunks === "boolean") {
    p3d.streamChunks = snapshot.streamChunks;
    const sc = $("#p3dStreamChunks");
    if (sc) sc.checked = p3d.streamChunks;
  }
  if (snapshot.chunkEdits && typeof snapshot.chunkEdits === "object") {
    p3d.chunkEdits = JSON.parse(JSON.stringify(snapshot.chunkEdits));
    if (p3d.chunks) {
      p3d.chunks.forEach((ch) => {
        p3d.scene.remove(ch.group);
        p3dDisposeObject(ch.group);
      });
      p3d.chunks.clear();
      p3d.lastChunkKey = "";
    }
  }

  const byId = new Map();
  const pendingAttach = [];
  (snapshot.items || []).forEach((it) => {
    const obj = p3dAddItem(it.type, it.color, it.matType, it.pos, it.rotY, it.scl, true);
    if (obj) {
      if (it.id) {
        obj.userData.id = it.id;
        const m = String(it.id).match(/^blk_(\d+)$/);
        if (m) p3dNextId = Math.max(p3dNextId, parseInt(m[1], 10) + 1);
      }
      obj.rotation.set(it.rotX || 0, it.rotY || 0, it.rotZ || 0);
      obj.userData.locked = !!it.locked;
      obj.userData.physicsEnabled = !!it.physicsEnabled;
      obj.userData.hasCollision = it.hasCollision !== false;
      obj.userData.seatYaw = Number(it.seatYaw) || 0;
      obj.userData.seatOffY = Number(it.seatOffY) || 0;
      if (it.interState && typeof it.interState === "object") obj.userData.interState = { ...it.interState };
      byId.set(obj.userData.id, obj);
      if (it.parentId) pendingAttach.push({ obj, parentId: it.parentId, attachFace: it.attachFace || "custom", pos: it.pos, rotX: it.rotX, rotY: it.rotY, rotZ: it.rotZ, scl: it.scl });
    }
  });
  pendingAttach.forEach((entry) => {
    const p = byId.get(entry.parentId);
    if (p && p !== entry.obj) {
      p.add(entry.obj);
      entry.obj.position.set(entry.pos[0], entry.pos[1], entry.pos[2]);
      entry.obj.rotation.set(entry.rotX || 0, entry.rotY || 0, entry.rotZ || 0);
      entry.obj.scale.set(entry.scl[0], entry.scl[1], entry.scl[2]);
      entry.obj.userData.parentId = p.userData.id;
      entry.obj.userData.attachFace = entry.attachFace;
      entry.obj.userData.sleeping = true;
    }
  });
}

function p3dPushHistory() {
  if (!p3d) return;
  const snap = JSON.stringify(p3dSerialize());
  if (p3d.history[p3d.historyIndex] === snap) return;
  p3d.history = p3d.history.slice(0, p3d.historyIndex + 1);
  p3d.history.push(snap);
  if (p3d.history.length > 40) p3d.history.shift();
  p3d.historyIndex = p3d.history.length - 1;
  p3dScheduleSave(snap);
}

let p3dSaveTimer = 0;
function p3dScheduleSave(snap) {
  clearTimeout(p3dSaveTimer);
  p3dSaveTimer = setTimeout(() => {
    try { localStorage.setItem(P3D_STORAGE_KEY, snap); } catch {}
  }, 280);
}

function p3dUndo() {
  if (!p3d || p3d.historyIndex <= 0) { showToast("Không thể hoàn tác thêm."); return; }
  p3d.historyIndex--;
  const snap = JSON.parse(p3d.history[p3d.historyIndex]);
  p3dRestore(snap);
  try { localStorage.setItem(P3D_STORAGE_KEY, p3d.history[p3d.historyIndex]); } catch {}
}

function p3dRedo() {
  if (!p3d || p3d.historyIndex >= p3d.history.length - 1) { showToast("Không có bước làm lại."); return; }
  p3d.historyIndex++;
  const snap = JSON.parse(p3d.history[p3d.historyIndex]);
  p3dRestore(snap);
  try { localStorage.setItem(P3D_STORAGE_KEY, p3d.history[p3d.historyIndex]); } catch {}
}

function p3dLoadFromStorage() {
  try {
    const raw = localStorage.getItem(P3D_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.items) || !data.items.length) return false;
    p3dRestore(data);
    p3d.history = [raw];
    p3d.historyIndex = 0;
    return true;
  } catch {
    return false;
  }
}

function p3dLoadTemplate(announce = true) {
  if (!p3d) return;
  const items = [
    // Đại lộ chính nối liền mạch với ngã tư X = -8
    { type: "road", color: "#334155", matType: "matte", pos: [-12, 0, 3.2], rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-4, 0, 3.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [0, 0, 3.2],   rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [4, 0, 3.2],   rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [8, 0, 3.2],   rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [12, 0, 3.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, 3.2],  rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, -0.8], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, -4.8], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, -8.8], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, 7.2],  rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "road", color: "#334155", matType: "matte", pos: [-8, 0, 11.2], rotY: Math.PI / 2, scl: [1, 1, 1] },
    // Vạch qua đường & đèn giao thông
    { type: "crosswalk",     color: "#f8fafc", matType: "matte", pos: [-4.6, 0, 3.2], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "crosswalk",     color: "#f8fafc", matType: "matte", pos: [-8, 0, -0.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "traffic_light", color: "#1e293b", matType: "metal", pos: [-5.6, 0, 0.5], rotY: 0, scl: [1, 1, 1] },
    // Vỉa hè 2 bên đại lộ
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [-4, 0, 0.5], rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [0, 0, 0.5],  rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [4, 0, 0.5],  rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [8, 0, 0.5],  rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [12, 0, 0.5], rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [-4, 0, 5.9], rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [0, 0, 5.9],  rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [4, 0, 5.9],  rotY: 0, scl: [1, 1, 1] },
    { type: "sidewalk", color: "#cbd5e1", matType: "matte", pos: [8, 0, 5.9],  rotY: 0, scl: [1, 1, 1] },
    // Biệt thự trung tâm cỡ lớn (9.6m x 8.4m, tường cao 3.5m) + ban công + nội thất đầy đủ
    { type: "floor",   color: "#e2e8f0", matType: "matte", pos: [0.2, 0, -4.8], rotY: 0, scl: [3.2, 1, 2.8] },
    { type: "wall",    color: "#fef3c7", matType: "matte", pos: [0.2, 0, -9.0], rotY: 0, scl: [3.2, 1.35, 1] },
    { type: "wall",    color: "#fde68a", matType: "matte", pos: [-4.6, 0, -4.8], rotY: Math.PI / 2, scl: [2.8, 1.35, 1] },
    { type: "wall",    color: "#fde68a", matType: "matte", pos: [5.0, 0, -4.8],  rotY: Math.PI / 2, scl: [2.8, 1.35, 1] },
    { type: "wall",    color: "#fef3c7", matType: "matte", pos: [-2.65, 0, -0.6], rotY: 0, scl: [1.3, 1.35, 1] },
    { type: "wall",    color: "#fef3c7", matType: "matte", pos: [3.05, 0, -0.6],  rotY: 0, scl: [1.3, 1.35, 1] },
    { type: "door",    color: "#92400e", matType: "matte", pos: [0.2, 0, -0.6],   rotY: 0, scl: [1.3, 1.35, 1] },
    { type: "window",  color: "#93c5fd", matType: "glass", pos: [-4.58, 1.05, -4.8], rotY: Math.PI / 2, scl: [1.4, 1.2, 1] },
    { type: "window",  color: "#93c5fd", matType: "glass", pos: [4.98, 1.05, -4.8],  rotY: Math.PI / 2, scl: [1.4, 1.2, 1] },
    { type: "window",  color: "#93c5fd", matType: "glass", pos: [-2.6, 1.05, -0.58], rotY: 0, scl: [1.2, 1.2, 1] },
    { type: "window",  color: "#93c5fd", matType: "glass", pos: [3.0, 1.05, -0.58],  rotY: 0, scl: [1.2, 1.2, 1] },
    { type: "roof",    color: "#dc2626", matType: "matte", pos: [0.2, 3.45, -4.8], rotY: 0, scl: [3.1, 1.15, 2.8] },
    { type: "balcony", color: "#e2e8f0", matType: "matte", pos: [0.2, 2.6, -0.1],  rotY: 0, scl: [1.6, 1, 1] },
    // Nội thất chi tiết trong nhà trung tâm
    { type: "rug",      color: "#f43f5e", matType: "matte", pos: [-1.8, 0.08, -4.2], rotY: 0, scl: [1.1, 1, 1.1] },
    { type: "sofa",     color: "#3b82f6", matType: "matte", pos: [-1.8, 0.08, -3.1], rotY: Math.PI, scl: [1, 1, 1] },
    { type: "table",    color: "#b07d4f", matType: "matte", pos: [-1.8, 0.08, -4.4], rotY: 0, scl: [1, 1, 1] },
    { type: "tvstand",  color: "#334155", matType: "gloss", pos: [-1.8, 0.08, -6.1], rotY: 0, scl: [1, 1, 1] },
    { type: "lamp",     color: "#fde047", matType: "neon",  pos: [-3.9, 0.08, -2.0], rotY: 0, scl: [1, 1, 1] },
    { type: "shelf",    color: "#a16207", matType: "matte", pos: [-4.1, 0.08, -5.2], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "plant",    color: "#22c55e", matType: "matte", pos: [4.2, 0.08, -1.6],  rotY: 0, scl: [1, 1, 1] },
    { type: "bed",      color: "#f8fafc", matType: "matte", pos: [3.4, 0.08, -7.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "wardrobe", color: "#8d5524", matType: "matte", pos: [4.2, 0.08, -4.0],  rotY: -Math.PI / 2, scl: [1, 1, 1] },
    { type: "kitchen",  color: "#f8fafc", matType: "gloss", pos: [-2.2, 0.08, -8.3], rotY: 0, scl: [1, 1, 1] },
    { type: "fridge",   color: "#e2e8f0", matType: "gloss", pos: [-0.2, 0.08, -8.3], rotY: 0, scl: [1, 1, 1] },
    { type: "chair",    color: "#64748b", matType: "matte", pos: [1.6, 0.08, -4.4],  rotY: -Math.PI / 2, scl: [1, 1, 1] },
    // Quán Cafe / Cửa hàng đối diện bên đường (9.0m x 7.5m)
    { type: "floor",       color: "#f1f5f9", matType: "matte", pos: [0.5, 0, 10.6],  rotY: 0, scl: [3.0, 1, 2.5] },
    { type: "wall",        color: "#e0f2fe", matType: "matte", pos: [0.5, 0, 14.3],  rotY: 0, scl: [3.0, 1.35, 1] },
    { type: "wall",        color: "#bae6fd", matType: "matte", pos: [-4.0, 0, 10.6], rotY: Math.PI / 2, scl: [2.5, 1.35, 1] },
    { type: "wall",        color: "#bae6fd", matType: "matte", pos: [5.0, 0, 10.6],  rotY: Math.PI / 2, scl: [2.5, 1.35, 1] },
    { type: "wall",        color: "#e0f2fe", matType: "matte", pos: [-2.25, 0, 6.9], rotY: 0, scl: [1.2, 1.35, 1] },
    { type: "wall",        color: "#e0f2fe", matType: "matte", pos: [3.25, 0, 6.9],  rotY: 0, scl: [1.2, 1.35, 1] },
    { type: "door",        color: "#0369a1", matType: "matte", pos: [0.5, 0, 6.9],   rotY: 0, scl: [1.3, 1.35, 1] },
    { type: "window",      color: "#93c5fd", matType: "glass", pos: [-2.2, 1.05, 6.88], rotY: 0, scl: [1.4, 1.2, 1] },
    { type: "window",      color: "#93c5fd", matType: "glass", pos: [3.2, 1.05, 6.88],  rotY: 0, scl: [1.4, 1.2, 1] },
    { type: "shop_awning", color: "#ef4444", matType: "matte", pos: [0.5, 2.75, 6.3],  rotY: Math.PI, scl: [1.7, 1, 1] },
    { type: "roof",        color: "#0284c7", matType: "matte", pos: [0.5, 3.45, 10.6], rotY: 0, scl: [2.9, 1.15, 2.5] },
    { type: "kitchen",     color: "#f8fafc", matType: "gloss", pos: [-0.8, 0.08, 13.4], rotY: Math.PI, scl: [1.1, 1, 1] },
    { type: "fridge",      color: "#e2e8f0", matType: "gloss", pos: [1.5, 0.08, 13.4],  rotY: Math.PI, scl: [1, 1, 1] },
    { type: "shelf",       color: "#a16207", matType: "matte", pos: [3.8, 0.08, 13.4],  rotY: Math.PI, scl: [1, 1, 1] },
    { type: "table",       color: "#b07d4f", matType: "matte", pos: [-1.8, 0.08, 9.6],  rotY: 0, scl: [1, 1, 1] },
    { type: "chair",       color: "#f59e0b", matType: "matte", pos: [-2.7, 0.08, 9.6],  rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "table",       color: "#b07d4f", matType: "matte", pos: [2.8, 0.08, 9.6],   rotY: 0, scl: [1, 1, 1] },
    { type: "chair",       color: "#f59e0b", matType: "matte", pos: [3.7, 0.08, 9.6],   rotY: -Math.PI / 2, scl: [1, 1, 1] },
    // Công viên cây xanh, bồn hoa & trạm xe buýt
    { type: "grass_block", color: "#22c55e", matType: "matte", pos: [10.0, 0, -4.8], rotY: 0, scl: [8.0, 0.14, 8.0] },
    { type: "pine_tree",   color: "#15803d", matType: "matte", pos: [12.5, 0, -7.0], rotY: 0, scl: [1.25, 1.25, 1.25] },
    { type: "pine_tree",   color: "#16a34a", matType: "matte", pos: [7.6, 0, -6.8],  rotY: 0, scl: [1.1, 1.1, 1.1] },
    { type: "flower_bed",  color: "#ec4899", matType: "matte", pos: [7.8, 0, -1.6],  rotY: 0, scl: [1, 1, 1] },
    { type: "flower_bed",  color: "#ec4899", matType: "matte", pos: [12.2, 0, -1.6], rotY: 0, scl: [1, 1, 1] },
    { type: "bench",       color: "#92400e", matType: "matte", pos: [10.0, 0, -3.2], rotY: 0, scl: [1, 1, 1] },
    { type: "arch",        color: "#e2e8f0", matType: "matte", pos: [10.0, 0, -0.6], rotY: 0, scl: [1.2, 1.2, 1] },
    { type: "bus_stop",    color: "#0284c7", matType: "metal", pos: [9.5, 0, 6.6],   rotY: Math.PI, scl: [1, 1, 1] },
    { type: "streetlamp",  color: "#1e293b", matType: "metal", pos: [-3.5, 0, 0.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "streetlamp",  color: "#1e293b", matType: "metal", pos: [5.8, 0, 0.2],   rotY: 0, scl: [1, 1, 1] },
    { type: "streetlamp",  color: "#1e293b", matType: "metal", pos: [12.8, 0, 0.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "utility_pole",color: "#475569", matType: "metal", pos: [-5.6, 0, 6.2],  rotY: 0, scl: [1, 1, 1] },
    { type: "signpost",    color: "#eab308", matType: "metal", pos: [-5.8, 0, -1.2], rotY: 0, scl: [1, 1, 1] },
    // Xe cộ sẵn sàng lái
    { type: "car",        color: "#ef4444", matType: "gloss", pos: [-2.2, 0, 3.2], rotY: Math.PI / 2, scl: [1, 1, 1] },
    { type: "motorbike",  color: "#2563eb", matType: "gloss", pos: [2.8, 0, 2.5],  rotY: -Math.PI / 2, scl: [1, 1, 1] },
    { type: "truck",      color: "#f59e0b", matType: "matte", pos: [8.5, 0, 3.8],  rotY: -Math.PI / 2, scl: [1, 1, 1] },
    { type: "helicopter", color: "#10b981", matType: "gloss", pos: [9.8, 0, 10.6], rotY: Math.PI, scl: [1, 1, 1] }
  ];
  p3dRestore({ floorColor: "#dbeafe", items });
  p3dPushHistory();
  if (announce) showToast("Đã nạp khu phố Roblox Studio rộng lớn.");
}

async function p3dExportGLB() {
  if (!p3d || !p3d.items.length) { showToast("Chưa có khối 3D nào để xuất."); return; }
  try {
    const expMod = await import("three/addons/exporters/GLTFExporter.js");
    const exporter = new expMod.GLTFExporter();
    const exportGroup = new p3d.THREE.Group();
    p3d.items.forEach((it) => exportGroup.add(it.clone()));
    exporter.parse(
      exportGroup,
      (result) => {
        const blob = new Blob([result], { type: "model/gltf-binary" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "rika-design-3d.glb";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
        showToast("Đã xuất file 3D (.glb).");
      },
      (err) => {
        console.error(err);
        showToast("Lỗi khi xuất file GLB.");
      },
      { binary: true }
    );
  } catch (err) {
    console.error(err);
    showToast("Không tải được bộ xuất GLB.");
  }
}


function p3dAnimateDropIn(mesh, targetY, targetScale) {
  const start = performance.now();
  const dur = 360;
  const startY = targetY + 0.7;
  mesh.position.y = startY;
  mesh.scale.set(targetScale[0] * 0.05, targetScale[1] * 0.05, targetScale[2] * 0.05);

  function step(now) {
    if (!p3d || !mesh.parent) return;
    const t = Math.min(1, (now - start) / dur);
    const ease = 1 - Math.pow(1 - t, 3);
    const bounce = t < 0.8 ? ease : 1 + Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.06;
    mesh.position.y = startY + (targetY - startY) * ease;
    mesh.scale.set(targetScale[0] * bounce, targetScale[1] * bounce, targetScale[2] * bounce);
    if (t < 1) requestAnimationFrame(step);
    else {
      mesh.position.y = targetY;
      mesh.scale.set(targetScale[0], targetScale[1], targetScale[2]);
    }
  }
  requestAnimationFrame(step);
}

async function p3dRestoreAnimated(snapshot) {
  if (!p3d || !snapshot) return;
  const myToken = ++p3dAnimToken;
  p3dSelect(null);
  p3d.items.forEach((o) => {
    p3d.scene.remove(o);
    p3dDisposeObject(o);
  });
  p3d.items = [];

  if (snapshot.floorColor) {
    p3d.floor.material.color.set(snapshot.floorColor);
    const fc = $("#p3dFloorColor");
    if (fc) fc.value = snapshot.floorColor;
  }

  const orderRank = (type) => {
    if (type === "floor" || type === "rug") return 0;
    if (type === "wall" || type === "pillar") return 1;
    if (type === "door" || type === "window" || type === "stairs" || type === "arch") return 2;
    if (["bed", "sofa", "wardrobe", "kitchen", "desk", "table", "tvstand", "chair"].includes(type)) return 3;
    return 4;
  };

  const sorted = (snapshot.items || []).slice().sort((a, b) => orderRank(a.type) - orderRank(b.type));
  const hint = $("#p3dHint");
  const prevHint = hint ? hint.textContent : "";

  for (let i = 0; i < sorted.length; i++) {
    if (myToken !== p3dAnimToken || !p3d) break;
    const it = sorted[i];
    const obj = p3dAddItem(it.type, it.color, it.matType, it.pos, it.rotY, it.scl, true);
    if (obj) {
      obj.userData.locked = !!it.locked;
      const ty = Array.isArray(it.pos) ? (Number(it.pos[1]) || 0) : 0;
      const ts = Array.isArray(it.scl) ? it.scl : [1, 1, 1];
      p3dAnimateDropIn(obj, ty, ts);
      if (hint) {
        hint.textContent = `AI đang đặt: ${obj.userData.name} (${i + 1}/${sorted.length})...`;
      }
    }
    const stepDelay = sorted.length > 50 ? 35 : (sorted.length > 25 ? 110 : 240);
    await new Promise((r) => setTimeout(r, stepDelay));
  }

  if (hint) hint.textContent = prevHint;
}

function p3dFitCameraToScene() {
  if (!p3d || !p3d.items.length) return;
  const THREE = p3d.THREE;
  const box = new THREE.Box3();
  p3d.items.forEach((it) => box.expandByObject(it));
  if (box.isEmpty()) return;
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 6);
  const dist = Math.min(400, Math.max(8, maxDim * 1.15));
  p3d.orbit.target.set(center.x, Math.max(0.5, center.y * 0.45), center.z);
  p3d.camera.position.set(center.x + dist * 0.72, Math.max(5, dist * 0.62), center.z + dist * 0.82);
  p3d.orbit.update();
}

let p3dAiBusy = false;

function parse3DSceneJSON(raw) {
  let text = String(raw || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .trim();

  // Remove trailing commas before } or ]
  text = text.replace(/,\s*([}\]])/g, "$1");

  const objMatch = text.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      const parsed = JSON.parse(objMatch[0]);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length) return parsed;
    } catch {}
  }

  // Fallback for truncated or slightly malformed JSON: salvage every complete item object inside "items"
  const floorMatch = text.match(/"floorColor"\s*:\s*"(#[0-9a-fA-F]{6})"/);
  const floorColor = floorMatch ? floorMatch[1] : "#e8ecf2";
  const itemsIdx = text.search(/"items"\s*:\s*\[/);
  const scanFrom = itemsIdx >= 0 ? text.indexOf("[", itemsIdx) : text.indexOf("[");
  const items = [];

  if (scanFrom >= 0) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    let itemStart = -1;

    for (let i = scanFrom; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === "\\") { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === "{") {
        if (depth === 0) itemStart = i;
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0 && itemStart >= 0) {
          const chunk = text.slice(itemStart, i + 1).replace(/,\s*([}\]])/g, "$1");
          try {
            const obj = JSON.parse(chunk);
            if (obj && typeof obj === "object" && obj.type) items.push(obj);
          } catch {}
          itemStart = -1;
        }
      }
    }
  }

  if (items.length) return { floorColor, items };
  throw new Error("AI không trả về dữ liệu JSON hợp lệ.");
}

const P3D_TYPE_METRICS = {
  box:      { w: 1.0,  h: 1.0,   d: 1.0,  supportY: 1.0 },
  cylinder: { w: 1.0,  h: 1.0,   d: 1.0,  supportY: 1.0 },
  sphere:   { w: 1.0,  h: 1.0,   d: 1.0,  supportY: 1.0 },
  cone:     { w: 1.1,  h: 1.1,   d: 1.1,  supportY: 1.1 },
  pyramid:  { w: 1.3,  h: 1.0,   d: 1.3,  supportY: 1.0 },
  arch:     { w: 1.65, h: 2.125, d: 0.4,  supportY: 2.125 },
  wall:     { w: 3.0,  h: 2.6,   d: 0.2,  supportY: 2.6 },
  door:     { w: 1.1,  h: 2.2,   d: 0.16, supportY: 2.2 },
  window:   { w: 1.4,  h: 1.28,  d: 0.14, supportY: 1.28 },
  floor:    { w: 3.0,  h: 0.08,  d: 3.0,  supportY: 0.08 },
  stairs:   { w: 1.2,  h: 1.5,   d: 2.1,  supportY: 1.5 },
  pillar:   { w: 0.45, h: 2.62,  d: 0.45, supportY: 2.62 },
  sofa:     { w: 2.1,  h: 0.925, d: 0.9,  supportY: 0.40 },
  table:    { w: 1.3,  h: 0.485, d: 0.75, supportY: 0.485 },
  desk:     { w: 1.6,  h: 0.78,  d: 0.8,  supportY: 0.78 },
  chair:    { w: 0.5,  h: 0.98,  d: 0.5,  supportY: 0.48 },
  bed:      { w: 1.8,  h: 0.875, d: 2.2,  supportY: 0.49 },
  wardrobe: { w: 1.4,  h: 2.1,   d: 0.6,  supportY: 2.1 },
  tvstand:  { w: 1.8,  h: 1.3,   d: 0.45, supportY: 0.42 },
  lamp:     { w: 0.56, h: 1.75,  d: 0.56, supportY: 1.75 },
  plant:    { w: 0.64, h: 1.0,   d: 0.64, supportY: 1.0 },
  rug:      { w: 2.4,  h: 0.025, d: 1.6,  supportY: 0.025 },
  kitchen:  { w: 2.24, h: 0.93,  d: 0.74, supportY: 0.91 },
  fence:    { w: 1.9,  h: 0.9,   d: 0.08, supportY: 0.9 },
  grass_block: { w: 1.02, h: 1.0, d: 1.02, supportY: 1.0 },
  brick_block: { w: 1.01, h: 1.0, d: 1.01, supportY: 1.0 },
  iron_block:  { w: 1.02, h: 1.0, d: 1.02, supportY: 1.0 },
  wood_block:  { w: 1.02, h: 1.0, d: 1.02, supportY: 1.0 },
  glass_block: { w: 1.0,  h: 1.0, d: 1.0,  supportY: 1.0 },
  invisible_block: { w: 1.0, h: 1.0, d: 1.0, supportY: 1.0 },
  sit_block: { w: 0.72, h: 0.22, d: 0.72, supportY: 0.22 },
  interior_seat_block: { w: 0.75, h: 0.75, d: 0.75, supportY: 0.75 },
  road:     { w: 4.0,  h: 0.06,  d: 3.6,  supportY: 0.06 },
  sidewalk: { w: 4.0,  h: 0.12,  d: 1.8,  supportY: 0.12 },
  roof:     { w: 3.4,  h: 1.1,   d: 3.2,  supportY: 1.1 },
  car:      { w: 1.56, h: 1.1,   d: 2.8,  supportY: 1.1 },
  motorbike:{ w: 0.56, h: 0.95,  d: 1.6,  supportY: 0.95 },
  truck:    { w: 1.8,  h: 1.65,  d: 3.5,  supportY: 1.65 },
  airplane: { w: 3.8,  h: 1.5,   d: 3.2,  supportY: 1.5 },
  helicopter:{ w: 3.2, h: 1.45,  d: 3.2,  supportY: 1.45 },
  boat:     { w: 1.4,  h: 1.1,   d: 2.8,  supportY: 1.1 },
  bench:    { w: 1.6,  h: 0.96,  d: 0.55, supportY: 0.48 },
  streetlamp:{ w: 0.6, h: 3.3,   d: 0.4,  supportY: 3.3 },
  pine_tree:{ w: 1.7,  h: 2.65,  d: 1.7,  supportY: 2.65 },
  crate:    { w: 0.9,  h: 0.87,  d: 0.9,  supportY: 0.87 },
  barrier:  { w: 1.5,  h: 0.75,  d: 0.32, supportY: 0.75 },
  signpost:      { w: 0.65, h: 2.32,  d: 0.1,  supportY: 2.32 },
  fridge:        { w: 0.85, h: 1.92,  d: 0.78, supportY: 1.92 },
  shelf:         { w: 1.4,  h: 1.85,  d: 0.4,  supportY: 1.85 },
  balcony:       { w: 3.2,  h: 1.05,  d: 1.2,  supportY: 0.12 },
  shop_awning:   { w: 3.4,  h: 0.8,   d: 1.3,  supportY: 0.8 },
  traffic_light: { w: 0.4,  h: 3.6,   d: 0.4,  supportY: 3.6 },
  crosswalk:     { w: 3.6,  h: 0.04,  d: 1.8,  supportY: 0.04 },
  utility_pole:  { w: 0.4,  h: 4.5,   d: 0.4,  supportY: 4.5 },
  bus_stop:      { w: 3.2,  h: 2.45,  d: 1.4,  supportY: 2.45 },
  flower_bed:    { w: 2.2,  h: 0.55,  d: 0.9,  supportY: 0.55 },
  terrain_ridge: { w: 16.0, h: 13.5,  d: 16.0, supportY: 13.5 },
  toilet:        { w: 0.48, h: 0.88,  d: 0.56, supportY: 0.88 },
  side_road:     { w: 4.0,  h: 0.05,  d: 2.4,  supportY: 0.05 },
  roundabout:    { w: 11.2, h: 0.22,  d: 11.2, supportY: 0.22 },
  fountain:      { w: 4.0,  h: 1.36,  d: 4.0,  supportY: 1.36 }
};

function p3dGetXZBounds(it) {
  const m = P3D_TYPE_METRICS[it.type] || P3D_TYPE_METRICS.box;
  const sx = it.scl[0] || 1;
  const sy = it.scl[1] || 1;
  const sz = it.scl[2] || 1;
  const hw = (m.w * sx) * 0.5;
  const hd = (m.d * sz) * 0.5;
  const c = Math.abs(Math.cos(it.rotY || 0));
  const s = Math.abs(Math.sin(it.rotY || 0));
  const rx = hw * c + hd * s;
  const rz = hw * s + hd * c;
  return {
    minX: it.pos[0] - rx,
    maxX: it.pos[0] + rx,
    minZ: it.pos[2] - rz,
    maxZ: it.pos[2] + rz,
    height: m.h * sy,
    supportTop: it.pos[1] + m.supportY * sy
  };
}

function p3dGroundAIItems(items) {
  if (!Array.isArray(items) || !items.length) return items;
  const GROUND_ONLY = new Set(["floor", "rug", "wall", "door", "stairs", "pillar", "sofa", "bed", "wardrobe", "fence", "arch"]);
  const NON_SUPPORT = new Set(["window", "lamp", "plant", "cone", "sphere", "fence"]);

  // Process lower items first so stacked supports resolve bottom-up
  const ordered = items.map((it, idx) => ({ it, idx }))
    .sort((a, b) => {
      const rank = (t) => (t === "floor" || t === "rug" ? 0 : t === "pyramid" ? 2 : 1);
      const rDiff = rank(a.it.type) - rank(b.it.type);
      return rDiff !== 0 ? rDiff : (a.it.pos[1] - b.it.pos[1]);
    });

  const placed = [];

  for (const entry of ordered) {
    const it = entry.it;
    const b = p3dGetXZBounds(it);
    const y = it.pos[1];

    // Ensure doors/windows protrude cleanly through 0.2m walls instead of being buried
    if (it.type === "door" || it.type === "window") {
      let wallSupport = null;
      for (const p of placed) {
        if (p.it.type !== "wall" && p.it.type !== "box") continue;
        const pb = p.bounds;
        const pad = 0.25;
        const overlapXZ =
          b.minX <= pb.maxX + pad && b.maxX >= pb.minX - pad &&
          b.minZ <= pb.maxZ + pad && b.maxZ >= pb.minZ - pad;
        if (overlapXZ) {
          wallSupport = pb;
          if (p.it.type === "wall") {
            const minSclZ = it.type === "door" ? 1.5 : 1.8;
            if ((it.scl[2] || 1) < minSclZ) it.scl[2] = minSclZ;
          }
          break;
        }
      }
      if (it.type === "window") {
        if (wallSupport) {
          const maxWinY = Math.max(0.2, wallSupport.supportTop - b.height * 0.5);
          it.pos[1] = +Math.max(0.2, Math.min(y, maxWinY)).toFixed(3);
        } else {
          it.pos[1] = 0;
        }
        placed.push({ it, bounds: p3dGetXZBounds(it) });
        continue;
      }
    }

    // Elevated pyramid roofs snap cleanly onto the highest overlapping wall/box top
    if (it.type === "pyramid" && y >= 1.0) {
      let roofTop = null;
      for (const p of placed) {
        if (p.it.type !== "wall" && p.it.type !== "box" && p.it.type !== "pillar") continue;
        const pb = p.bounds;
        const overlapX = Math.min(b.maxX, pb.maxX) - Math.max(b.minX, pb.minX);
        const overlapZ = Math.min(b.maxZ, pb.maxZ) - Math.max(b.minZ, pb.minZ);
        if (overlapX > 0.05 && overlapZ > 0.05) {
          if (roofTop === null || pb.supportTop > roofTop) roofTop = pb.supportTop;
        }
      }
      if (roofTop !== null) {
        it.pos[1] = +Math.max(0, roofTop).toFixed(3);
        placed.push({ it, bounds: p3dGetXZBounds(it) });
        continue;
      }
    }

    if (y <= 0.02) {
      it.pos[1] = 0;
      placed.push({ it, bounds: p3dGetXZBounds(it) });
      continue;
    }

    // Find valid supporting object underneath this item in XZ
    let bestSupportTop = null;
    for (const p of placed) {
      if (NON_SUPPORT.has(p.it.type)) continue;
      if (GROUND_ONLY.has(it.type) && p.it.type !== "floor" && p.it.type !== "rug" && p.it.type !== "box") continue;

      const pb = p.bounds;
      const cx = it.pos[0];
      const cz = it.pos[2];
      const centerInside = cx >= pb.minX - 0.15 && cx <= pb.maxX + 0.15 && cz >= pb.minZ - 0.15 && cz <= pb.maxZ + 0.15;
      const overlapX = Math.min(b.maxX, pb.maxX) - Math.max(b.minX, pb.minX);
      const overlapZ = Math.min(b.maxZ, pb.maxZ) - Math.max(b.minZ, pb.minZ);
      const hasOverlap = overlapX > 0.08 && overlapZ > 0.08;

      if ((centerInside || hasOverlap) && pb.supportTop <= y + 0.45) {
        if (bestSupportTop === null || pb.supportTop > bestSupportTop) {
          bestSupportTop = pb.supportTop;
        }
      }
    }

    it.pos[1] = bestSupportTop !== null ? +Math.max(0, bestSupportTop).toFixed(3) : 0;
    placed.push({ it, bounds: p3dGetXZBounds(it) });
  }

  return items;
}

function p3dSerializeForAI() {
  const base = p3dSerialize();
  base.items = base.items.map((it) => {
    const b = p3dGetXZBounds(it);
    return {
      ...it,
      bounds: {
        xRange: [+b.minX.toFixed(2), +b.maxX.toFixed(2)],
        yRange: [+it.pos[1].toFixed(2), +b.supportTop.toFixed(2)],
        zRange: [+b.minZ.toFixed(2), +b.maxZ.toFixed(2)],
        yMin: +it.pos[1].toFixed(3),
        yMax: +b.supportTop.toFixed(3),
        size: [+(b.maxX - b.minX).toFixed(2), +b.height.toFixed(2), +(b.maxZ - b.minZ).toFixed(2)]
      }
    };
  });
  return base;
}

function p3dEnsureBrightFloorColor(hex) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#dce3ec";
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.42 ? "#dce3ec" : clean;
}

function p3dHostAiready() {
  return typeof settings !== "undefined" && typeof findPlusModel === "function";
}

function p3dGetFastGeminiModel() {
  if (!p3dHostAiready()) return null;
  if (settings.allowExternalAI !== false) {
    const gemId = plusKey("gemini", "gemini-3.5-flash-lite");
    const gemModel = findPlusModel(gemId);
    if (gemModel && plusUsable(gemModel)) return gemModel;
    const cur = findPlusModel(settings.provider);
    if (cur && plusUsable(cur)) return cur;
  }
  return findPlusModel("openrouter");
}

async function p3dCallExternalPollinations(userMsg, sysPrompt) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => { try { ctrl.abort(); } catch {} }, 25000);
  try {
    const res = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: userMsg }
        ],
        temperature: 0.7
      }),
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error("External AI HTTP " + res.status);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("External AI không trả về nội dung.");
    return content;
  } finally {
    clearTimeout(tid);
  }
}

function p3dCaptureViewportForAI() {
  if (!p3d || !p3d.renderer || !p3d.scene || !p3d.camera) return [];
  try {
    const wasBoxVis = p3d.boxHelper ? p3d.boxHelper.visible : false;
    const wasTrVis = p3d.transform ? p3d.transform.visible : false;
    if (p3d.boxHelper) p3d.boxHelper.visible = false;
    if (p3d.transform) p3d.transform.visible = false;

    p3d.renderer.render(p3d.scene, p3d.camera);
    const srcCanvas = p3d.renderer.domElement;

    if (p3d.boxHelper) p3d.boxHelper.visible = wasBoxVis;
    if (p3d.transform) p3d.transform.visible = wasTrVis;

    const sw = srcCanvas.width || 640;
    const sh = srcCanvas.height || 360;
    const maxDim = 896;
    let tw = sw, th = sh;
    if (tw > maxDim || th > maxDim) {
      if (tw >= th) { th = Math.round((sh * maxDim) / sw); tw = maxDim; }
      else { tw = Math.round((sw * maxDim) / sh); th = maxDim; }
    }

    const tmp = document.createElement("canvas");
    tmp.width = Math.max(1, tw);
    tmp.height = Math.max(1, th);
    const ctx = tmp.getContext("2d");
    ctx.fillStyle = document.body.classList.contains("dark") ? "#121824" : "#eef3fa";
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(srcCanvas, 0, 0, tmp.width, tmp.height);

    const dataUrl = tmp.toDataURL("image/jpeg", 0.82);
    const base64 = dataUrl.split(",")[1] || "";
    if (!base64) return [];
    return [{ name: "planner3d-screen.jpg", mimeType: "image/jpeg", data: base64, dataUrl }];
  } catch (e) {
    console.warn("Capture 3D viewport failed:", e);
    return [];
  }
}

async function p3dCallFastAI(userMsg, sysPrompt, images = []) {
  if (!p3dHostAiready()) throw new Error("AI_NOT_CONFIGURED");
  const hasImages = Array.isArray(images) && images.length > 0;
  const tried = [];

  if (hasImages && settings.allowExternalAI !== false) {
    const gemModel = findPlusModel(plusKey("gemini", "gemini-3.5-flash-lite"));
    if (gemModel && plusUsable(gemModel)) tried.push(gemModel);
    const nvVl = findPlusModel(plusKey("openrouter", "nvidia/nemotron-3.5-super-vl:free"));
    if (nvVl && plusUsable(nvVl)) tried.push(nvVl);
  }

  const fastGem = p3dGetFastGeminiModel();
  if (fastGem && !tried.some((m) => m.id === fastGem.id)) tried.push(fastGem);

  const cur = findPlusModel(settings.provider);
  if (cur && plusUsable(cur) && !tried.some((m) => m.id === cur.id)) tried.push(cur);

  const rika = findPlusModel("openrouter");
  if (rika && !tried.some((m) => m.id === rika.id)) tried.push(rika);

  let lastErr = null;

  // Pass 1: try with viewport screenshot if available
  if (hasImages) {
    for (const m of tried) {
      if (isPlusModel(m.id) && m.tags && !m.tags.includes("vision") && m.provider !== "gemini") continue;
      try {
        if (isPlusModel(m.id)) {
          return await requestPlusAI([{ role: "user", content: userMsg }], sysPrompt, {
            _model: m,
            images,
            parallel: true,
            timeoutMs: 28000,
            noGoogleTools: true
          });
        }
        return await requestAI([{ role: "user", content: userMsg }], sysPrompt, {
          providerOverride: m.id,
          images,
          parallel: true
        });
      } catch (err) {
        lastErr = err;
      }
    }
  }

  // Pass 2: fallback text + coordinates JSON (if no vision key or model rejected image)
  for (const m of tried) {
    try {
      if (isPlusModel(m.id)) {
        return await requestPlusAI([{ role: "user", content: userMsg }], sysPrompt, {
          _model: m,
          parallel: true,
          timeoutMs: 25000,
          noGoogleTools: true
        });
      }
      return await requestAI([{ role: "user", content: userMsg }], sysPrompt, {
        providerOverride: m.id,
        parallel: true
      });
    } catch (err) {
      lastErr = err;
    }
  }

  if (settings.allowExternalAI !== false) {
    try {
      return await p3dCallExternalPollinations(userMsg, sysPrompt);
    } catch (extErr) {
      lastErr = extErr;
    }
  }

  throw lastErr || new Error("Không thể kết nối AI.");
}

async function p3dRunAI(userReq) {
  const promptText = String(userReq || "").trim();
  if (!promptText || !p3d || p3dAiBusy) return;
  if (!p3dHostAiready()) {
    _showToast("Tính năng AI cần app chính (chưa cấu hình model).");
    return;
  }

  const fab = $("#p3dAiFab");
  const sendBtn = $("#p3dAiSend");
  const statusEl = $("#p3dAiStatus");
  const panel = $("#p3dAiPanel");

  p3dAiBusy = true;
  if (fab) fab.classList.add("is-busy");
  if (sendBtn) sendBtn.disabled = true;

  const activeModel = p3dGetFastGeminiModel();
  if (statusEl) statusEl.textContent = (activeModel ? activeModel.name : "Gemini 3.5 Flash") + " đang tạo nhanh...";

  const validTypes = new Set();
  Object.values(P3D_CATALOG).forEach((arr) => arr.forEach((it) => validTypes.add(it.type)));
  const validMats = new Set(["matte", "gloss", "metal", "glass", "neon"]);

  const hasExisting = p3d.items.length > 0;
  const forceFresh = /\b(tạo mới hoàn toàn|xóa làm lại|làm lại từ đầu|xóa hết tạo mới)\b/i.test(promptText);
  const currentScene = (hasExisting && !forceFresh) ? p3dSerializeForAI() : null;
  const screenImages = hasExisting ? p3dCaptureViewportForAI() : [];

  if (statusEl) {
    statusEl.textContent = screenImages.length
      ? "Đang gửi ảnh màn hình 3D cho AI xem..."
      : (activeModel ? activeModel.name : "Gemini 3.5 Flash") + " đang tạo nhanh...";
  }

  const sizeGuide = Object.entries(P3D_TYPE_METRICS)
    .map(([k, v]) => `${k}:[${v.w},${v.h},${v.d}]`)
    .join(", ");

  const baseSysPrompt =
    "You are an expert 3D Architect & Scene Designer in an INFINITE 3D space. Build or fix EXACTLY what the user asks for at realistic scale!\n" +
    "VISUAL INSPECTION & SCREENSHOT RULE:\n" +
    "- When an image of the user's current 3D viewport is attached, LOOK CAREFULLY at the screenshot AND the current scene JSON (`bounds` gives exact world xRange:[minX,maxX], yRange:[yMin,yMax], zRange:[minZ,maxZ], size:[sx,sy,sz]).\n" +
    "- Use `bounds.xRange`, `bounds.yRange`, `bounds.zRange` so new/fixed objects align flush with existing walls, floors, and furniture without guessing.\n" +
    "- Identify visual errors (floating objects, overlapping/clipping meshes, backwards rotation, misaligned/diagonal roofs, buried doors/windows) and fix them while keeping good parts unless a brand new scene is requested.\n" +
    "COORDINATE SYSTEM, AXES & FACING RULES (CRITICAL):\n" +
    "- Axes: +X = Right, -X = Left, +Z = Front (toward camera), -Z = Back, +Y = Up. Ground is y = 0.\n" +
    "- Pivot: EVERY object has its origin at its BOTTOM CENTER (local y = 0). Objects on the ground MUST have pos[1] = 0 (or y = 0.08 if standing on a `floor` tile).\n" +
    "- Facing direction: `sofa`, `bed`, `chair`, `wardrobe`, `tvstand`, `door`, `stairs`, `kitchen` face +Z at rotY = 0 (rotY: 1.5708 faces +X, 3.1416 faces -Z, -1.5708 faces -X).\n" +
    "- Span axis: `wall` [3,2.6,0.2], `door` [1.1,2.2,0.16], `window` [1.4,1.28,0.14] span along X at rotY = 0, and along Z at rotY = 1.5708.\n" +
    "- Default [width(X), height(Y), depth(Z)] at scl:[1,1,1]: " + sizeGuide + ".\n" +
    "HOUSE, WALL, OPENING & ROOF MATH (FOLLOW EXACTLY):\n" +
    "- Rectangular room/house of width W (along X) and depth D (along Z) centered at (cx, cz):\n" +
    "  * Floor (`floor` 3x0.08x3): pos:[cx, 0, cz], rotY:0, scl:[+(W/3).toFixed(2), 1, +(D/3).toFixed(2)].\n" +
    "  * Back wall: pos:[cx, 0, +(cz - D/2).toFixed(2)], rotY:0, scl:[+(W/3).toFixed(2), 1, 1].\n" +
    "  * Front wall: pos:[cx, 0, +(cz + D/2).toFixed(2)], rotY:0, scl:[+(W/3).toFixed(2), 1, 1].\n" +
    "  * Left wall: pos:[+(cx - W/2).toFixed(2), 0, cz], rotY:1.5708, scl:[+(D/3).toFixed(2), 1, 1].\n" +
    "  * Right wall: pos:[+(cx + W/2).toFixed(2), 0, cz], rotY:1.5708, scl:[+(D/3).toFixed(2), 1, 1].\n" +
    "- Doors & Windows on walls: match the wall's rotY, place `door` at y=0 (or 0.08) and `window` at y=1.1, and ALWAYS set `scl[2] >= 1.6` (e.g. scl:[1,1,1.8]) so it protrudes cleanly through the 0.2m wall.\n" +
    "- `pyramid` ROOF FORMULA: `pyramid` at rotY=0 has corners on X/Z axes! ALWAYS set `rotY: 0.7854` (45 deg) so its flat sides align with X/Z walls. At rotY=0.7854, its effective axis-aligned width/depth is `0.9192 * scl`. Therefore, to cover a W x D house/box of height H with slight eaves, ALWAYS set `pos:[cx, H, cz], rotY:0.7854, scl:[+(W*1.18).toFixed(2), roofH, +(D*1.18).toFixed(2)]` (e.g. for a 4x4 box of height 3.5: pos:[bx, 3.5, bz], rotY:0.7854, scl:[4.72, 1.8, 4.72]; for a 6x6 room of height 2.6: pos:[cx, 2.6, cz], rotY:0.7854, scl:[7.08, 2.0, 7.08]).\n" +
    "- Stacking on furniture: set pos[1] = support_y + support_height * support_scl_y inside the support's [x, z] footprint.\n" +
    "- Street / neighborhood: span x in [-26, 26], z in [-18, 18], roads/sidewalks with `floor` at y=0, houses with `box` + `pyramid` roof using the roof formula above.\n" +
    "- ADDING ANOTHER HOUSE / BUILDING RULE (CRITICAL): When `currentScene` is provided and the user asks to add another house/building (e.g. \"thêm 1 căn nhà\", \"xây thêm nhà\", \"add another house\"), YOU MUST KEEP ALL EXISTING ITEMS from `currentScene.items` unchanged in your output `items` array, and APPEND the new house's items.\n" +
    "- SPACING RULE FOR ADDITIONAL HOUSE: Place the new house BESIDE the existing house (default to the +X right side, aligned at the same Z center) with an empty gap between them equal to ABOUT 1 HOUSE WIDTH (gap ≈ W of one house). Specifically, if existing structures end at `maxX` and one house has width `W`, place the new house's center at `cx_new = maxX + W + W/2` (do NOT overlap `maxX` and do NOT replace the old house).\n" +
    "- ALWAYS use bright neutral `floorColor` like \"#dce3ec\" (NEVER black/dark).\n" +
    'Output ONLY a single valid JSON object (no markdown, no extra text) with keys: "note" (short 1-sentence Vietnamese summary of what you saw on screen & fixed/built), "floorColor", and "items" (20 to 60 items for a new scene, or all existing items + new items up to 150 when adding to an existing scene).\n' +
    "Available types: " + Array.from(validTypes).join(", ") + ".\n" +
    "Available matType: matte, gloss, metal, glass, neon.\n" +
    'Each item: {"type":"...", "color":"#rrggbb", "matType":"matte", "pos":[x,y,z], "rotY":radians, "scl":[sx,sy,sz]}.';

  let scenePlacementHint = "";
  if (currentScene && currentScene.items.length) {
    const structItems = currentScene.items.filter((it) => it.type !== "floor" && it.type !== "rug");
    const refItems = structItems.length ? structItems : currentScene.items;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    refItems.forEach((it) => {
      minX = Math.min(minX, it.bounds.xRange[0]);
      maxX = Math.max(maxX, it.bounds.xRange[1]);
      minZ = Math.min(minZ, it.bounds.zRange[0]);
      maxZ = Math.max(maxZ, it.bounds.zRange[1]);
    });
    const totalW = +(maxX - minX).toFixed(2);
    const estHouseW = +Math.max(3.5, Math.min(8, totalW)).toFixed(2);
    const centerZ = +((minZ + maxZ) * 0.5).toFixed(2);
    const nextCenterX = +(maxX + estHouseW + estHouseW * 0.5).toFixed(2);
    scenePlacementHint =
      `\n[SCENE OCCUPANCY SUMMARY] Existing structures occupy x:[${minX.toFixed(2)}, ${maxX.toFixed(2)}], z:[${minZ.toFixed(2)}, ${maxZ.toFixed(2)}]. ` +
      `If the user asks to add another house beside it (1 house-width gap ≈ ${estHouseW}m), keep all existing items and center the new house around pos:[${nextCenterX}, 0, ${centerZ}] with width ≈ ${estHouseW}m.\n`;
  }

  const userMsg = (currentScene
    ? "Attached is a screenshot of the user's current 3D screen, plus the current 3D scene JSON with bounds:\n" + JSON.stringify(currentScene) + scenePlacementHint + "\n"
    : "Create a brand new 3D scene from scratch.\n\n") +
    "User request (Vietnamese): " + promptText +
    "\n\nReturn ONLY the valid JSON object:";

  try {
    const raw = await p3dCallFastAI(userMsg, baseSysPrompt, screenImages);
    const parsed = parse3DSceneJSON(raw);

    const bestScene = {
      floorColor: p3dEnsureBrightFloorColor(parsed.floorColor),
      items: (parsed.items || []).slice(0, 180).map((it) => {
        const type = validTypes.has(it?.type) ? it.type : "box";
        const color = /^#[0-9a-f]{6}$/i.test(it?.color || "") ? it.color : p3dFindCatalogItem(type).color;
        const matType = validMats.has(it?.matType) ? it.matType : "matte";
        const pos = Array.isArray(it?.pos) && it.pos.length === 3
          ? [
              Math.max(-500, Math.min(500, Number(it.pos[0]) || 0)),
              Math.max(0, Math.min(120, Number(it.pos[1]) || 0)),
              Math.max(-500, Math.min(500, Number(it.pos[2]) || 0))
            ]
          : [0, 0, 0];
        const rotY = Number.isFinite(Number(it?.rotY)) ? Number(it.rotY) : 0;
        const scl = Array.isArray(it?.scl) && it.scl.length === 3
          ? [
              Math.max(0.1, Math.min(80, Number(it.scl[0]) || 1)),
              Math.max(0.1, Math.min(80, Number(it.scl[1]) || 1)),
              Math.max(0.1, Math.min(80, Number(it.scl[2]) || 1))
            ]
          : [1, 1, 1];
        return { type, color, matType, pos, rotY, scl };
      })
    };

    bestScene.items = p3dGroundAIItems(bestScene.items);
    if (!bestScene.items.length) throw new Error("Danh sách khối 3D trống.");

    if (panel) panel.classList.add("hidden");
    await p3dRestoreAnimated(bestScene);
    p3dFitCameraToScene();
    p3dPushHistory();
    const aiNote = typeof parsed.note === "string" ? parsed.note.trim() : "";
    if (statusEl) {
      statusEl.textContent = aiNote
        ? aiNote
        : "Xong · " + (activeModel ? activeModel.name : "Gemini 3.5 Flash");
    }
    showToast(aiNote ? aiNote : `Đã dựng xong ${bestScene.items.length} khối 3D!`);
  } catch (err) {
    console.error("AI 3D error:", err);
    if (statusEl) statusEl.textContent = "Lỗi: " + (err?.message || "Thử lại");
    showToast("AI chưa tạo được: " + (err?.message || "Lỗi kết nối"));
  } finally {
    p3dAiBusy = false;
    if (fab) fab.classList.remove("is-busy");
    if (sendBtn) sendBtn.disabled = false;
  }
}

let p3dUiBound = false;
function initPlanner3DUIBindings() {
  ensurePlanner3DModal();
  if (p3dUiBound) return;
  p3dUiBound = true;

  // Tự gắn nút đóng modal & nút cấp quyền AI (không phụ thuộc thứ tự Script.js)
  document.querySelectorAll('#planner3dModal [data-close="planner3dModal"]').forEach((el) => {
    el.addEventListener("click", () => _closeModal("planner3dModal"));
  });
  _$("#p3dAiPermBtn")?.addEventListener("click", () => {
    if (typeof global.plusOpenHub === "function") global.plusOpenHub();
    if (typeof global.plusToggleKeys === "function") global.plusToggleKeys(true);
    _showToast("Cấp quyền & nhập API Key Google Gemini / AI bên ngoài");
  });
  if (p3dBindingsDone) return;
  p3dBindingsDone = true;

  // Catalog category tabs
  $$("#p3dCatTabs .p3d-cat-tab").forEach((tab) => {
    tab.addEventListener("click", () => p3dRenderCatalog(tab.dataset.cat));
  });


  ["#p3dAiPanel", "#p3dInspector"].forEach((sel) => {
    const el = $(sel);
    if (!el) return;
    ["pointerdown", "touchstart", "touchend", "mousedown", "keydown", "keyup", "input"].forEach((evt) => {
      el.addEventListener(evt, (e) => e.stopPropagation());
    });
  });

  ["#p3dAiInput"].forEach((sel) => {
    const inp = $(sel);
    if (!inp) return;
    inp.removeAttribute("readonly");
    inp.disabled = false;
    inp.addEventListener("touchend", (e) => {
      e.stopPropagation();
      if (document.activeElement !== inp) {
        setTimeout(() => inp.focus({ preventScroll: true }), 0);
      }
    });
  });

  const setAiPanelOpen = (willOpen) => {
    const panel = $("#p3dAiPanel");
    if (!panel) return;
    if (panel._aiTimer) { clearTimeout(panel._aiTimer); panel._aiTimer = 0; }
    if (willOpen) {
      panel.classList.remove("hidden", "is-closing");
      const st = $("#p3dAiStatus");
      if (st && !p3dAiBusy) st.textContent = (typeof plusModelLabel === "function" && typeof settings !== "undefined") ? ("Dùng: " + plusModelLabel(settings.provider)) : "AI tạo cảnh 3D";
      $("#p3dAiInput")?.focus();
    } else if (!panel.classList.contains("hidden")) {
      panel.classList.add("is-closing");
      panel._aiTimer = setTimeout(() => {
        panel._aiTimer = 0;
        panel.classList.add("hidden");
        panel.classList.remove("is-closing");
      }, 210);
    }
  };
  // AI 3D Assistant FAB & Panel
  $("#p3dAiFab")?.addEventListener("click", () => {
    const panel = $("#p3dAiPanel");
    if (!panel) return;
    setAiPanelOpen(panel.classList.contains("hidden") || panel.classList.contains("is-closing"));
  });
  $("#p3dAiClose")?.addEventListener("click", () => setAiPanelOpen(false));
  $$("#p3dAiPanel .p3d-ai-chips button").forEach((chip) => {
    chip.addEventListener("click", () => {
      const p = chip.dataset.aiPrompt || "";
      const inp = $("#p3dAiInput");
      if (inp) inp.value = p;
      p3dRunAI(p);
    });
  });
  $("#p3dAiSend")?.addEventListener("click", () => {
    p3dRunAI($("#p3dAiInput")?.value || "");
  });
  $("#p3dAiInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      p3dRunAI($("#p3dAiInput")?.value || "");
    }
  });

  // Side menu collapse / expand arrows with smooth grid transition resize sync
  const syncWorkspaceResize = () => {
    requestAnimationFrame(p3dResize);
    setTimeout(p3dResize, 100);
    setTimeout(p3dResize, 220);
    setTimeout(p3dResize, 300);
  };
  $("#p3dWorkspace")?.addEventListener("transitionend", (e) => {
    if (e.target && e.target.id === "p3dWorkspace") p3dResize();
  });
  $("#p3dToggleLeft")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const ws = $("#p3dWorkspace");
    const btn = $("#p3dToggleLeft");
    if (!ws || !btn) return;
    const hidden = ws.classList.toggle("hide-left");
    btn.textContent = hidden ? "›" : "‹";
    syncWorkspaceResize();
  });
  $("#p3dToggleRight")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const ws = $("#p3dWorkspace");
    const btn = $("#p3dToggleRight");
    if (!ws || !btn) return;
    const hidden = ws.classList.toggle("hide-right");
    btn.textContent = hidden ? "‹" : "›";
    syncWorkspaceResize();
  });

  // Camera control modes
  $$(".p3d-cam-bar .p3d-cam-btn").forEach((btn) => {
    btn.addEventListener("click", () => p3dSetCamMode(btn.dataset.cmode));
  });

  // Transform modes
  $$(".p3d-gizmo-bar .p3d-tool").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!p3d) return;
      const mode = btn.dataset.tmode || "translate";
      p3d.transform.setMode(mode);
      p3dSetCamMode("edit");
      $$(".p3d-gizmo-bar .p3d-tool").forEach((b) => b.classList.toggle("is-on", b === btn));
    });
  });

  // View 2D / 3D
  $("#p3dView3D")?.addEventListener("click", () => p3dSetViewMode(false));
  $("#p3dView2D")?.addEventListener("click", () => p3dSetViewMode(true));

  // Topbar actions
  $("#p3dUndo")?.addEventListener("click", p3dUndo);
  $("#p3dRedo")?.addEventListener("click", p3dRedo);
  $("#p3dSnap")?.addEventListener("click", () => p3d && p3dSetSnap(!p3d.snap));
  $("#p3dFocusBtn")?.addEventListener("click", () => {
    if (!p3d) return;
    if (p3d.items.length) p3dFitCameraToScene();
    else p3dSetViewMode(p3d.mode2D);
    showToast("Đã căn giữa góc nhìn.");
  });
  $("#p3dTemplateBtn")?.addEventListener("click", () => p3dLoadTemplate(true));
  $("#p3dClearBtn")?.addEventListener("click", () => {
    if (!p3d || !p3d.items.length) return;
    p3dRestore({ items: [] });
    p3dPushHistory();
    showToast("Đã dọn trống cảnh 3D.");
  });
  $("#p3dExportGlb")?.addEventListener("click", p3dExportGLB);
  $("#p3dShot")?.addEventListener("click", () => {
    if (!p3d) return;
    const wasVis = p3d.boxHelper.visible;
    p3d.boxHelper.visible = false;
    p3d.transform.visible = false;
    p3d.renderer.render(p3d.scene, p3d.camera);
    const url = p3d.renderer.domElement.toDataURL("image/png");
    p3d.boxHelper.visible = wasVis;
    p3d.transform.visible = true;
    const a = document.createElement("a");
    a.href = url;
    a.download = "rika-planner-3d.png";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
    showToast("Đã lưu ảnh thiết kế 3D.");
  });

  // Environment controls
  $("#p3dFloorColor")?.addEventListener("input", (e) => {
    if (!p3d) return;
    p3d.floor.material.color.set(e.target.value);
    p3dPushHistory();
  });
  $("#p3dShowGrid")?.addEventListener("change", (e) => {
    if (p3d) p3d.grid.visible = !!e.target.checked;
  });
  $("#p3dStreamChunks")?.addEventListener("change", (e) => {
    if (!p3d) return;
    p3d.streamChunks = !!e.target.checked;
    p3d.lastChunkKey = "";
    p3dUpdateChunks(p3d.orbit.target.x, p3d.orbit.target.z);
    p3dPushHistory();
  });
  $("#p3dOptPhysics")?.addEventListener("change", (e) => {
    if (!p3d || !p3d.selected) return;
    p3d.selected.userData.physicsEnabled = !!e.target.checked;
    p3d.selected.userData.velY = 0;
    p3d.selected.userData.sleeping = false;
    p3dPushHistory();
  });
  $("#p3dOptCollision")?.addEventListener("change", (e) => {
    if (!p3d || !p3d.selected) return;
    p3d.selected.userData.hasCollision = !!e.target.checked;
    p3dPushHistory();
  });
  $("#p3dSeatYaw")?.addEventListener("change", (e) => {
    if (!p3d || !p3d.selected) return;
    p3d.selected.userData.seatYaw = Number(e.target.value) || 0;
    p3dPushHistory();
  });
  $("#p3dSeatOffY")?.addEventListener("change", (e) => {
    if (!p3d || !p3d.selected) return;
    p3d.selected.userData.seatOffY = Number(e.target.value) || 0;
    p3dPushHistory();
  });
  $("#p3dAttachPickBtn")?.addEventListener("click", () => {
    if (!p3d || !p3d.selected) return;
    p3d.attachPickMode = !p3d.attachPickMode;
    const btn = $("#p3dAttachPickBtn");
    if (btn) btn.textContent = p3d.attachPickMode ? "Đang chọn..." : "Chọn khối cha";
    if (p3d.attachPickMode) showToast("Chạm vào khối cha muốn gắn vào!");
  });
  $("#p3dDetachBtn")?.addEventListener("click", () => {
    if (p3d && p3d.selected) p3dDetachItem(p3d.selected);
  });

  // Inspector controls
  const bindPos = (id, axis) => {
    $("#" + id)?.addEventListener("change", (e) => {
      if (!p3d || !p3d.selected || p3d.selected.userData.locked) return;
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) {
        p3d.selected.position[axis] = axis === "y" ? Math.max(0, v) : v;
        p3dPushHistory();
      }
    });
  };
  bindPos("p3dPosX", "x");
  bindPos("p3dPosY", "y");
  bindPos("p3dPosZ", "z");

  const bindRotAxis = (axis, rangeId, numId) => {
    const applyRot = (deg) => {
      if (!p3d || !p3d.selected || p3d.selected.userData.locked) return;
      const d = Math.max(0, Math.min(360, Number(deg) || 0));
      p3d.selected.rotation[axis] = (d * Math.PI) / 180;
      if ($("#" + rangeId)) $("#" + rangeId).value = d;
      if ($("#" + numId)) $("#" + numId).value = d;
      if (p3d.boxHelper) p3d.boxHelper.update();
    };
    $("#" + rangeId)?.addEventListener("input", (e) => {
      p3dHighlightTransformAxis(axis);
      applyRot(e.target.value);
    });
    $("#" + rangeId)?.addEventListener("change", () => {
      p3dHighlightTransformAxis(null);
      p3dPushHistory();
    });
    $("#" + numId)?.addEventListener("change", (e) => {
      applyRot(e.target.value);
      p3dPushHistory();
    });
  };
  bindRotAxis("x", "p3dRotXRange", "p3dRotXNum");
  bindRotAxis("y", "p3dRotYRange", "p3dRotYNum");
  bindRotAxis("z", "p3dRotZRange", "p3dRotZNum");

  const bindScl = (id, axis) => {
    $("#" + id)?.addEventListener("change", (e) => {
      if (!p3d || !p3d.selected || p3d.selected.userData.locked) return;
      const v = Math.max(0.1, Math.min(20, parseFloat(e.target.value) || 1));
      p3d.selected.scale[axis] = v;
      p3dPushHistory();
    });
  };
  bindScl("p3dSclX", "x");
  bindScl("p3dSclY", "y");
  bindScl("p3dSclZ", "z");

  $("#p3dColorPicker")?.addEventListener("input", (e) => {
    if (!p3d || !p3d.selected) return;
    p3dApplyMaterialProps(p3d.selected, e.target.value, p3d.selected.userData.matType || "matte");
  });
  $("#p3dColorPicker")?.addEventListener("change", p3dPushHistory);

  $$("#p3dSwatches button").forEach((sw) => {
    sw.addEventListener("click", () => {
      if (!p3d || !p3d.selected) return;
      const col = sw.dataset.col;
      $("#p3dColorPicker").value = col;
      p3dApplyMaterialProps(p3d.selected, col, p3d.selected.userData.matType || "matte");
      p3dPushHistory();
    });
  });

  $$("#p3dMatGrid .p3d-mat-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!p3d || !p3d.selected) return;
      const mat = btn.dataset.mat || "matte";
      p3dApplyMaterialProps(p3d.selected, p3d.selected.userData.color || "#10a37f", mat);
      $$("#p3dMatGrid .p3d-mat-btn").forEach((b) => b.classList.toggle("is-on", b === btn));
      p3dPushHistory();
    });
  });

  $("#p3dDupBtn")?.addEventListener("click", p3dDuplicateSelected);
  $("#p3dDelBtn")?.addEventListener("click", p3dDeleteSelected);
  $("#p3dLockBtn")?.addEventListener("click", () => {
    if (!p3d || !p3d.selected) return;
    p3d.selected.userData.locked = !p3d.selected.userData.locked;
    p3dSelect(p3d.selected);
    p3dPushHistory();
  });

  // Keyboard shortcuts while Planner 3D modal is open
  document.addEventListener("keydown", (e) => {
    const modal = $("#planner3dModal");
    if (!modal || modal.classList.contains("hidden") || !p3d) return;
    const tag = document.activeElement?.tagName;
    const tTag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tTag === "INPUT" || tTag === "TEXTAREA" || tTag === "SELECT") return;
    if (global.RikaModules?.character3d?.isPlaying?.()) return;

    if (e.key === "w" || e.key === "W") {
      $(`.p3d-tool[data-tmode="translate"]`)?.click();
    } else if (e.key === "e" || e.key === "E") {
      $(`.p3d-tool[data-tmode="rotate"]`)?.click();
    } else if (e.key === "r" || e.key === "R") {
      $(`.p3d-tool[data-tmode="scale"]`)?.click();
    } else if ((e.key === "Delete" || e.key === "Backspace") && p3d.selected) {
      e.preventDefault();
      p3dDeleteSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && p3d.selected) {
      e.preventDefault();
      p3dDuplicateSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) p3dRedo();
      else p3dUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      p3dRedo();
    }
  });
}


  // Export & tự kết nối với các file khác
  global.openPlanner3D = openPlanner3D;
  global.initPlanner3DUIBindings = initPlanner3DUIBindings;
  global.RikaModules = global.RikaModules || {};
  global.RikaModules.planner3d = {
    name: "planner3d",
    open: openPlanner3D,
    init: initPlanner3DUIBindings,
    ensureModal: ensurePlanner3DModal,
    getState: () => p3d,
    setCamMode: p3dSetCamMode,
    setMode2D: p3dSetViewMode,
    select: p3dSelect,
    isCssRotated: p3dIsCssRotated,
    resolveEntityMovement: p3dResolveEntityMovement,
    getAllColliders: p3dGetAllColliders,
    setPlayModeVisibility: p3dSetPlayModeVisibility,
    getWorldBound: () => P3D_WORLD_BOUND,
    getDayNight: () => p3d?.dayNight || null,
    setDayNight: (patch) => {
      if (!p3d || !p3d.dayNight || !patch) return;
      Object.assign(p3d.dayNight, patch);
      p3dTickDayNight(0);
    },
    toggleLeftCatalog: (forceOpen) => {
      const ws = $("#p3dWorkspace");
      const btn = $("#p3dToggleLeft");
      if (!ws) return false;
      const shouldHide = typeof forceOpen === "boolean" ? !forceOpen : !ws.classList.contains("hide-left");
      ws.classList.toggle("hide-left", shouldHide);
      if (btn) btn.textContent = shouldHide ? "›" : "‹";
      requestAnimationFrame(p3dResize);
      setTimeout(p3dResize, 260);
      return !shouldHide;
    },
    wakeBlocksAbove: p3dWakeBlocksAbove,
    promoteChunkProp: p3dPromoteChunkProp,
    getZoneAt: p3dGetZoneAt,
    getTrafficSignal: p3dGetTrafficSignal,
    getWeather: () => p3d?.weather || null,
    setWeather: p3dSetWeather,
    saveWorldFull: p3dSaveFullWorld,
    loadWorldFull: p3dLoadFullWorld,
    CHUNK_SIZE: P3D_CHUNK_SIZE,
    WORLD_MAX_CHUNK: P3D_WORLD_MAX_CHUNK,
  };

  function autoConnectPlanner3D() {
    ensurePlanner3DModal();
    initPlanner3DUIBindings();
  }

  global.addEventListener("rika:open-planner3d", () => {
    openPlanner3D();
  });

  global.addEventListener("rika:spawn-shop-item", (e) => {
    if (!p3d || !e?.detail) return;
    const { type, x, z } = e.detail;
    const cat = p3dFindCatalogItem(type);
    const obj = p3dAddItem(type, cat.color || "#ef4444", cat.mat || "gloss", [Number(x) || 0, 0, Number(z) || 0], 0, [1, 1, 1], true);
    if (obj) p3dPushHistory();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoConnectPlanner3D, { once: true });
  } else {
    autoConnectPlanner3D();
  }
})(window);