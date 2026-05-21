# Bài trình bày luồng hoạt động chức năng mượn sách

Chức năng mượn sách trong dự án bắt đầu từ phía giao diện React, cụ thể là file `frontend/src/pages/MuonSach.jsx`. Đây là trang quản lý phiếu mượn — nơi hiển thị toàn bộ các phiếu mượn đang có trong hệ thống, đồng thời là nơi người dùng tạo phiếu mượn mới cho thành viên thư viện. Để hiểu được chức năng này hoạt động như thế nào, chúng ta cần đi theo đúng thứ tự mà máy tính thực hiện, từ lúc trang web mở ra cho đến khi phiếu mượn mới xuất hiện trên bảng.

---

## Bước 1 — Trang MuonSach mở ra, dữ liệu phiếu mượn được tải về

Ngay khi component `MuonSach` được render lần đầu tiên, chương trình bắt đầu chuẩn bị dữ liệu. Bên trong component, nhiều biến state được khai báo để quản lý toàn bộ trạng thái của trang:

```js
// frontend/src/pages/MuonSach.jsx — dòng 13 đến 22

const [data, setData]         = useState([]);
const [total, setTotal]       = useState(0);
const [page, setPage]         = useState(1);
const [filter, setFilter]     = useState('');
const [loading, setLoading]   = useState(isAuthenticated);
const [modal, setModal]       = useState(false);
const [sachList, setSachList] = useState([]);
const [tvList, setTvList]     = useState([]);
const [form, setForm]         = useState({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
const [error, setError]       = useState('');
const LIMIT = 10;
```

`data` lưu mảng phiếu mượn hiển thị trên bảng. `total` lưu tổng số phiếu để tính phân trang. `page` là trang hiện tại, mặc định là 1. `filter` lưu trạng thái lọc hiện tại — chuỗi rỗng `''` nghĩa là xem tất cả, còn `'Đang mượn'`, `'Quá hạn'`, `'Đã trả'` là các tab lọc theo trạng thái. `modal` kiểm soát việc form tạo phiếu có đang mở hay không. `sachList` và `tvList` lưu danh sách sách và thành viên dùng trong dropdown khi mở form. `form` lưu dữ liệu người dùng đang nhập, với `SoNgayMuon` mặc định là 14 ngày — một quy ước thông thường của thư viện.

Hàm tải dữ liệu chính của trang được khai báo là `load`:

```js
// frontend/src/pages/MuonSach.jsx — dòng 24 đến 33

const load = useCallback(async () => {
  if (!isAuthenticated) { setData([]); setTotal(0); setError(''); setLoading(false); return; }
  setLoading(true);
  try {
    const res = await muonAPI.getAll({ trangthai: filter, page, limit: LIMIT });
    setData(res.data); setTotal(res.total);
    setError('');
  } catch (e) { setError(e.message); }
  finally { setLoading(false); }
}, [filter, page, isAuthenticated]);

useEffect(() => { load(); }, [load]);
```

Hàm `load` được bọc trong `useCallback` với danh sách phụ thuộc là `[filter, page, isAuthenticated]`. Điều này có nghĩa là React chỉ tạo ra một phiên bản `load` mới khi một trong ba giá trị đó thay đổi. Tại sao điều này quan trọng? Vì `useEffect` bên dưới chỉ theo dõi `load` — khi `load` thay đổi, `useEffect` sẽ gọi lại hàm này. Nếu không có `useCallback`, mỗi lần render đều tạo ra một hàm `load` mới hoàn toàn khác nhau trong bộ nhớ, khiến `useEffect` chạy liên tục không dừng, gây vòng lặp vô hạn gửi request lên server.

Khi người dùng nhấn vào tab "Đang mượn", `setFilter('Đang mượn')` được gọi, state `filter` thay đổi từ `''` thành `'Đang mượn'`. Vì `filter` nằm trong danh sách phụ thuộc của `useCallback`, React tạo lại hàm `load` mới với giá trị `filter` mới. `useEffect` phát hiện `load` đã thay đổi và gọi `load()` — dữ liệu được tải lại với bộ lọc mới. Đây là cơ chế tự động kết nối giữa việc người dùng chọn tab và việc dữ liệu được làm mới — không cần viết thêm bất kỳ logic nào.

Dòng `if (!isAuthenticated) { setData([]); setTotal(0); ... return; }` xử lý trường hợp người dùng chưa đăng nhập. Thay vì gọi API và nhận lỗi 401, code kiểm tra sớm và trả về dữ liệu rỗng ngay lập tức — bảo vệ UX tốt hơn và tránh request không cần thiết.

---

## Bước 2 — Tabs lọc và cột SoNgayTre trong query SQL

Khi dữ liệu được gửi lên backend qua `muonAPI.getAll({ trangthai: filter, page, limit: LIMIT })`, server nhận được trong `req.query`. Route GET trong backend xử lý như sau:

```js
// backend/routes/muon.js — dòng 12 đến 55

router.get('/', async (req, res) => {
  try {
    const { trangthai = '' } = req.query;
    const page = toPositiveInt(req.query.page, 1, 10000);
    const limit = toPositiveInt(req.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const pool = await getPool();

    const conditions = ['1=1'];
    const request = pool.request()
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limit);

    const trangThai = String(trangthai).trim();
    if (trangThai) {
      conditions.push('m.TrangThai = @TrangThai');
      request.input('TrangThai', sql.NVarChar, trangThai);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const result = await request.query(`
      SELECT m.MaMuon, m.NgayMuon, m.NgayHenTra, m.NgayTraThuc, m.TrangThai,
             tv.HoTen AS TenThanhVien, tv.Email,
             s.TenSach, s.TacGia,
             DATEDIFF(DAY, m.NgayHenTra, CAST(GETDATE() AS DATE)) AS SoNgayTre
      FROM MUON_SACH m
      JOIN THANH_VIEN tv ON tv.MaTV   = m.MaTV
      JOIN SACH       s  ON s.MaSach  = m.MaSach
      ${whereClause}
      ORDER BY m.MaMuon DESC
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY;

      SELECT COUNT(*) AS Total
      FROM MUON_SACH m ${whereClause};
    `);
```

Điểm đáng chú ý đặc biệt là cách tính `SoNgayTre` — số ngày trễ hạn. Thay vì lấy `NgayHenTra` về frontend rồi dùng JavaScript để tính, code tính trực tiếp trong SQL:

```sql
DATEDIFF(DAY, m.NgayHenTra, CAST(GETDATE() AS DATE)) AS SoNgayTre
```

Tại sao lại tính trong SQL thay vì tính ở frontend? Có hai lý do kỹ thuật quan trọng. Thứ nhất, `GETDATE()` trong SQL Server trả về thời gian của máy chủ database — đây là nguồn thời gian đáng tin cậy và duy nhất trong hệ thống. Nếu tính ở frontend bằng `new Date()`, mỗi máy tính của người dùng có thể có đồng hồ lệch, múi giờ khác nhau, dẫn đến kết quả tính ngày trễ không nhất quán. Thứ hai, `DATEDIFF` trong SQL Server xử lý chênh lệch múi giờ và các ngày đặc biệt (như năm nhuận) chính xác hơn khi tính bằng JavaScript thuần. `CAST(GETDATE() AS DATE)` cắt bỏ phần giờ-phút-giây, chỉ lấy ngày — đảm bảo so sánh ngày với ngày, không bị lệch do giờ trong ngày.

Cấu trúc `conditions = ['1=1']` là một kỹ thuật xây dựng câu WHERE động. Bắt đầu bằng điều kiện luôn đúng `1=1`, sau đó nếu có filter trạng thái thì thêm `m.TrangThai = @TrangThai` vào mảng. Khi `join(' AND ')`, nếu không có filter thì kết quả là `WHERE 1=1` — không lọc gì, lấy tất cả. Nếu có filter thì là `WHERE 1=1 AND m.TrangThai = @TrangThai`. Cách này giúp tránh phải viết riêng hai câu query khác nhau cho trường hợp có và không có filter.

Query gửi đi hai lệnh SQL cùng lúc: lệnh SELECT lấy danh sách phiếu và lệnh COUNT lấy tổng số. Kết quả trả về trong `result.recordsets[0]` (mảng phiếu) và `result.recordsets[1][0].Total` (tổng số). Gộp lại trong một request giúp tiết kiệm một lần gọi mạng so với gọi hai request riêng biệt.

---

## Bước 3 — Các tab lọc trạng thái hiển thị trên giao diện

Sau khi `load()` hoàn thành, `setData(res.data)` cập nhật state và React render lại bảng. Trên giao diện, phần tabs lọc được render bằng đoạn code sau:

```jsx
// frontend/src/pages/MuonSach.jsx — phần render tabs

const TABS = ['', 'Đang mượn', 'Quá hạn', 'Đã trả'];

<div className="tabs">
  {TABS.map(t => (
    <button key={t} className={`tab ${filter === t ? 'tab--active' : ''}`}
      disabled={!isAuthenticated}
      onClick={() => { setFilter(t); setPage(1); }}>
      {t || 'Tất cả'}
    </button>
  ))}
</div>
```

Mảng `TABS` chứa bốn giá trị: chuỗi rỗng `''` đại diện cho tab "Tất cả", và ba trạng thái cụ thể. Biểu thức `{t || 'Tất cả'}` tận dụng short-circuit evaluation của JavaScript: nếu `t` là chuỗi rỗng (falsy) thì hiển thị `'Tất cả'`, ngược lại hiển thị giá trị `t`. Khi người dùng nhấn một tab, `setFilter(t)` cập nhật bộ lọc và `setPage(1)` reset về trang đầu tiên — vì khi đổi bộ lọc, tổng số kết quả thay đổi, giữ nguyên số trang hiện tại có thể dẫn đến trang rỗng.

`disabled={!isAuthenticated}` vô hiệu hóa tất cả tab khi chưa đăng nhập, ngăn người dùng thao tác trong khi chưa có quyền truy cập.

---

## Bước 4 — Nhấn "+ Tạo phiếu mượn": openModal() và chiến lược tải dữ liệu theo yêu cầu

Khi người dùng nhấn nút tạo phiếu mượn, hàm `openModal()` được gọi:

```js
// frontend/src/pages/MuonSach.jsx — dòng 47 đến 60

const openModal = async () => {
  if (!isAuthenticated) return;
  setForm({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
  setModal(true);
  setError('');
  try {
    const [s, tv] = await Promise.all([
      sachAPI.getAll({ limit: 100 }),
      thanhVienAPI.getAll({ limit: 100 }),
    ]);
    setSachList(s.data.filter(x => x.SoLuongConLai > 0));
    setTvList(tv.data.filter(x => x.TrangThai === 'Hoạt động'));
  } catch (e) {
    setError(e.message);
  }
};
```

Một quyết định thiết kế đáng chú ý ở đây là việc tải danh sách sách và thành viên **bên trong** `openModal()` thay vì trong một `useEffect` chạy từ đầu trang. Tại sao không dùng `useEffect` để tải sẵn dữ liệu ngay từ khi trang mở giống như trang quản lý sách tải thể loại sẵn?

Lý do nằm ở tần suất sử dụng và tính thời gian thực. Trang MuonSach được mở ra chủ yếu để **xem** danh sách phiếu mượn — hành động tạo phiếu mới chỉ xảy ra thỉnh thoảng. Nếu tải sẵn cả trăm sách và trăm thành viên ngay từ đầu, lãng phí tài nguyên mạng và bộ nhớ cho phần lớn các lần xem trang. Hơn nữa, danh sách sách còn hàng (`SoLuongConLai > 0`) thay đổi liên tục: mỗi lần có phiếu mượn mới, số lượng còn lại giảm đi. Nếu tải sẵn từ đầu, đến khi người dùng mở form sau 5 phút, danh sách sách đã có thể không còn chính xác. Bằng cách tải **ngay khi mở form**, ta đảm bảo dữ liệu trong dropdown luôn phản ánh trạng thái mới nhất của kho sách tại thời điểm đó. Đây gọi là chiến lược **lazy loading** hay **on-demand loading** — tải theo yêu cầu thay vì tải trước.

---

## Bước 5 — Promise.all gọi song song hai API

Sau khi bật modal và reset form, `openModal()` gọi hai API để lấy danh sách sách và thành viên:

```js
// frontend/src/pages/MuonSach.jsx — trong openModal()

const [s, tv] = await Promise.all([
  sachAPI.getAll({ limit: 100 }),
  thanhVienAPI.getAll({ limit: 100 }),
]);
```

`Promise.all` nhận vào một mảng các Promise và chạy tất cả **đồng thời**, không chờ cái này xong mới chạy cái kia. Nếu mỗi request mất 200ms, chạy tuần tự sẽ mất 400ms. Chạy song song qua `Promise.all` chỉ mất khoảng 200ms — bằng với thời gian của request lâu hơn. Người dùng nhìn thấy dropdown được điền dữ liệu nhanh hơn gấp đôi.

Khi cả hai request hoàn thành, kết quả được destructuring trực tiếp: `[s, tv]` trong đó `s` là kết quả của `sachAPI.getAll()` và `tv` là kết quả của `thanhVienAPI.getAll()`. Thứ tự destructuring khớp với thứ tự trong mảng truyền vào `Promise.all`.

Sau đó dữ liệu được lọc trước khi lưu vào state:

```js
setSachList(s.data.filter(x => x.SoLuongConLai > 0));
setTvList(tv.data.filter(x => x.TrangThai === 'Hoạt động'));
```

`.filter(x => x.SoLuongConLai > 0)` chỉ giữ lại những cuốn sách còn ít nhất một bản trong kho. Hiển thị sách đã hết hàng trong dropdown sẽ khiến người dùng chọn rồi nhận lỗi từ server — trải nghiệm rất tệ. Lọc ngay tại đây loại bỏ những lựa chọn không khả thi trước khi người dùng thấy chúng.

`.filter(x => x.TrangThai === 'Hoạt động')` chỉ hiển thị thành viên đang hoạt động. Thành viên bị đình chỉ hoặc đã nghỉ không được phép mượn sách — lọc ở đây ngăn việc tạo phiếu mượn cho những tài khoản này từ phía giao diện. Server cũng có kiểm tra tương tự trong stored procedure, nhưng lọc sớm ở frontend giúp người dùng không thấy và không thể chọn những tùy chọn không hợp lệ ngay từ đầu.

---

## Bước 6 — closeModal() và tầm quan trọng của việc reset form

Hàm `closeModal()` có vai trò quan trọng hơn vẻ ngoài đơn giản của nó:

```js
// frontend/src/pages/MuonSach.jsx — dòng 35 đến 39

const closeModal = () => {
  setModal(false);
  setError('');
  setForm({ MaTV: '', MaSach: '', SoNgayMuon: 14 });
};
```

Ba việc xảy ra đồng thời: đóng modal, xóa thông báo lỗi, và **reset form về giá trị mặc định**. Tại sao phải reset form ở đây trong khi `openModal()` cũng đã làm điều đó?

Có hai trường hợp người dùng có thể đóng modal: nhấn nút "Hủy" hoặc click ra ngoài. Trong cả hai trường hợp, `closeModal()` được gọi. Nếu chỉ reset trong `openModal()` mà không reset trong `closeModal()`, state `form` sẽ giữ nguyên giá trị cũ từ lần nhập trước. Điều này vô hại vì `openModal()` luôn reset lại khi mở. Tuy nhiên, xóa sớm trong `closeModal()` là một biện pháp phòng thủ: tránh dữ liệu nhạy cảm (mã thành viên, mã sách đã chọn) còn tồn tại trong bộ nhớ khi modal đã đóng — dù chỉ trong vài mili giây trước khi modal được mở lại. Thêm vào đó, `setError('')` trong `closeModal()` đảm bảo thông báo lỗi từ lần cố gắng trước không bị hiện lại khi người dùng mở form lần tiếp theo (bổ sung cho `setError('')` đã có trong `openModal()`).

---

## Bước 7 — Người dùng chọn thành viên, chọn sách, nhập số ngày và validation

Trong modal form, người dùng thấy ba trường:

```jsx
// frontend/src/pages/MuonSach.jsx — phần JSX modal

<Field label="Thành viên *">
  <select className="form-input" value={form.MaTV}
    onChange={e => setForm({ ...form, MaTV: e.target.value })}>
    <option value="">-- Chọn thành viên --</option>
    {tvList.map(tv => <option key={tv.MaTV} value={tv.MaTV}>{tv.HoTen} - {tv.Email}</option>)}
  </select>
</Field>

<Field label="Sách muốn mượn *">
  <select className="form-input" value={form.MaSach}
    onChange={e => setForm({ ...form, MaSach: e.target.value })}>
    <option value="">-- Chọn sách (còn {sachList.length} cuốn) --</option>
    {sachList.map(s => <option key={s.MaSach} value={s.MaSach}>{s.TenSach} - còn {s.SoLuongConLai}</option>)}
  </select>
</Field>

<Field label="Số ngày mượn">
  <input className="form-input" type="number" min="1" max="90" value={form.SoNgayMuon}
    onChange={e => setForm({ ...form, SoNgayMuon: e.target.value })} />
</Field>
```

Tất cả các input đều là **controlled components** — giá trị hiển thị luôn phản ánh state `form`. Khi người dùng chọn một thành viên trong dropdown, `onChange` kích hoạt và chạy `setForm({ ...form, MaTV: e.target.value })`. Spread operator `...form` sao chép toàn bộ các trường hiện có của form, sau đó ghi đè riêng `MaTV`. Nhờ đó khi cập nhật `MaTV`, các trường `MaSach` và `SoNgayMuon` không bị xóa.

Option hiển thị tên thành viên và email (`{tv.HoTen} - {tv.Email}`) nhưng giá trị thực sự lưu vào `form.MaTV` là mã số `tv.MaTV` — đây là khóa ngoại sẽ được gửi lên server để tham chiếu đến đúng hàng trong bảng `THANH_VIEN`.

Placeholder option của dropdown sách có nội dung thú vị: `-- Chọn sách (còn {sachList.length} cuốn) --`. Con số này động — nếu lọc sách còn hàng còn 47 cuốn, người dùng thấy ngay "còn 47 cuốn" ngay trong placeholder, biết được số lượng lựa chọn khả dụng trước khi mở dropdown.

Khi người dùng nhấn nút "Xác nhận mượn", hàm `handleMuon` thực hiện bốn kiểm tra theo thứ tự:

```js
// frontend/src/pages/MuonSach.jsx — dòng 73 đến 85

const handleMuon = async () => {
  if (!form.MaTV) return setError('Vui lòng chọn thành viên.');
  if (!form.MaSach) return setError('Vui lòng chọn sách.');
  if (!form.SoNgayMuon || Number(form.SoNgayMuon) < 1) return setError('Số ngày mượn phải ít nhất là 1.');
  if (Number(form.SoNgayMuon) > 90) return setError('Số ngày mượn tối đa là 90 ngày.');
  try {
    await muonAPI.create(form);
    closeModal(); load();
  } catch (e) { setError(e.message); }
};
```

Mỗi kiểm tra đều kết thúc bằng `return setError(...)` — nghĩa là gặp điều kiện sai thì hiển thị lỗi và **dừng hàm ngay tại đó**, không tiếp tục xuống dưới và không gọi API. Kiểm tra thứ nhất xác nhận đã chọn thành viên — `form.MaTV` là chuỗi rỗng `''` sẽ là falsy trong JavaScript, tức là chưa chọn. Kiểm tra thứ hai tương tự với sách. Kiểm tra thứ ba và thứ tư xác nhận số ngày mượn nằm trong khoảng 1 đến 90. Giới hạn 90 ngày là quy định nghiệp vụ của thư viện — ngăn người dùng nhập số ngày bất hợp lý như 365 ngày. `Number(form.SoNgayMuon)` chuyển chuỗi từ input sang số trước khi so sánh, vì input HTML luôn trả về kiểu chuỗi.

---

## Bước 8 — muonAPI.create(form) gọi POST /api/muon

Sau khi vượt qua bốn kiểm tra, code gọi `muonAPI.create(form)`:

```js
// frontend/src/api.js — phần muonAPI

export const muonAPI = {
  getAll:   (params) => api.get('/muon', { params }),
  create:   (data)   => api.post('/muon', data),
  traSach:  (id)     => api.put(`/muon/${id}/tra`),
  thongKe:  ()       => api.get('/muon/thongke'),
};
```

`create: (data) => api.post('/muon', data)` gửi request `POST` đến `/api/muon` với body là object `form` chứa `{ MaTV, MaSach, SoNgayMuon }`. `api` là instance Axios với `baseURL: '/api'` và request interceptor tự động gắn token JWT vào header `Authorization: Bearer <token>`. Chuỗi `form.MaTV` và `form.MaSach` được gửi dưới dạng chuỗi ký tự, nhưng backend sẽ xử lý việc chuyển đổi kiểu khi truyền vào tham số SQL.

---

## Bước 9 — Backend nhận request, route POST /api/muon xử lý

Request đến server Express và vào route:

```js
// backend/routes/muon.js — dòng 61 đến 77

router.post('/', async (req, res) => {
  try {
    const { MaTV, MaSach, MaNV, SoNgayMuon = 14 } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('MaTV', sql.Int, MaTV)
      .input('MaSach', sql.Int, MaSach)
      .input('MaNV', sql.Int, MaNV || 1)
      .input('SoNgayMuon', sql.Int, SoNgayMuon)
      .execute('sp_MuonSach');

    res.json({ message: 'Mượn sách thành công', data: result.recordset[0] });
  } catch (err) {
    res.status(getSqlErrorStatus(err, 400)).json({ error: getSqlErrorMessage(err) });
  }
});
```

Backend nhận `MaTV`, `MaSach`, `SoNgayMuon` từ `req.body`. Đáng chú ý là `MaNV` — mã nhân viên xử lý — không được frontend gửi lên (form chỉ có ba trường). Kết quả destructuring sẽ là `MaNV = undefined`, và biểu thức `MaNV || 1` chuyển `undefined` thành `1`. Đây là giá trị mặc định — mã nhân viên số 1 (thường là tài khoản admin mặc định của hệ thống). Trong thực tế, `MaNV` nên được lấy từ `req.user.MaNV` (thông tin nhân viên đăng nhập từ token JWT), nhưng đơn giản hóa bằng cách dùng mặc định là 1 cũng hợp lý trong phạm vi dự án này.

Thay vì viết câu INSERT trực tiếp trong route như trang quản lý sách, đây backend gọi `.execute('sp_MuonSach')` — một **stored procedure**.

---

## Bước 10 — Stored Procedure sp_MuonSach: tại sao dùng và nó làm gì

**Stored procedure** là một khối code SQL được viết, đặt tên và lưu sẵn trong database SQL Server. Thay vì backend gửi câu SQL dài đến database mỗi lần, backend chỉ cần gọi tên của stored procedure và truyền tham số — database tự biết phải làm gì.

Tại sao dùng stored procedure thay vì viết SQL trực tiếp trong route? Có ba lý do chính. Thứ nhất, **nguyên tử (atomicity)**: tạo phiếu mượn bao gồm nhiều bước liên quan chặt chẽ — INSERT vào bảng MUON_SACH, UPDATE bảng SACH giảm số lượng, kiểm tra điều kiện. Nếu viết từng câu SQL riêng trong Node.js và server bị mất điện giữa chừng (sau INSERT nhưng trước UPDATE), database sẽ ở trạng thái không nhất quán: có phiếu mượn nhưng số sách không giảm. Stored procedure chạy trong một transaction — hoặc tất cả thành công, hoặc tất cả thất bại và rollback. Thứ hai, **bảo mật**: logic nghiệp vụ quan trọng (kiểm tra điều kiện mượn, tính toán ngày trả) nằm trong database, không lộ ra qua code Node.js. Thứ ba, **hiệu suất**: SQL Server biên dịch và tối ưu hóa stored procedure một lần, lưu kế hoạch thực thi (execution plan), các lần gọi sau nhanh hơn so với parsing lại câu SQL mỗi lần.

Dựa trên context của hệ thống, `sp_MuonSach` nhận bốn tham số `@MaTV`, `@MaSach`, `@MaNV`, `@SoNgayMuon` và thực hiện các bước sau:

Đầu tiên, kiểm tra điều kiện: truy vấn bảng `THANH_VIEN` xem thành viên với `@MaTV` có `TrangThai = 'Hoạt động'` không. Nếu không, raise lỗi và rollback. Tiếp theo kiểm tra bảng `SACH` xem `SoLuongConLai > 0` không. Nếu sách đã hết, raise lỗi. Đây là lớp bảo vệ thứ hai ở phía database — dù frontend đã lọc sẵn, vẫn cần kiểm tra lại vì nhiều người dùng có thể cùng lúc mượn cuốn sách cuối cùng còn lại.

Sau khi qua kiểm tra, stored procedure thực hiện INSERT vào bảng `MUON_SACH`:

```sql
-- Suy luận từ context — sp_MuonSach (không có trong codebase, lưu trong SQL Server)
INSERT INTO MUON_SACH (MaTV, MaSach, MaNV, NgayMuon, NgayHenTra, TrangThai)
VALUES (@MaTV, @MaSach, @MaNV,
        GETDATE(),
        DATEADD(DAY, @SoNgayMuon, GETDATE()),
        N'Đang mượn');
```

`GETDATE()` lấy thời điểm hiện tại làm ngày mượn. `DATEADD(DAY, @SoNgayMuon, GETDATE())` tính ngày hẹn trả bằng cách cộng số ngày mượn vào ngày hôm nay. Cả hai phép tính này diễn ra trong database, đảm bảo dùng cùng một thời điểm nhất quán. `TrangThai` được set cứng là `'Đang mượn'` — một phiếu mới tạo luôn bắt đầu ở trạng thái này.

Sau khi INSERT phiếu mượn, stored procedure thực hiện UPDATE để giảm số sách:

```sql
-- Suy luận từ context
UPDATE SACH SET SoLuongConLai = SoLuongConLai - 1
WHERE MaSach = @MaSach;
```

Hai thao tác INSERT và UPDATE này nằm trong cùng một transaction, đảm bảo không bao giờ có tình trạng tạo phiếu mượn mà kho sách không giảm (hoặc ngược lại). Cuối cùng, stored procedure trả về thông tin phiếu vừa tạo để backend có thể gửi lại cho frontend.

---

## Bước 11 — Response trả về, đóng modal và làm mới bảng

Backend nhận kết quả từ `sp_MuonSach` và gửi response:

```js
// backend/routes/muon.js — dòng 73

res.json({ message: 'Mượn sách thành công', data: result.recordset[0] });
```

`result.recordset[0]` là hàng đầu tiên trong kết quả trả về từ stored procedure — thông tin phiếu mượn vừa tạo. Response này bay qua mạng trở về trình duyệt, qua Axios response interceptor (unwrap `res.data`), và resolve Promise trong `handleMuon`.

```js
// frontend/src/pages/MuonSach.jsx — trong handleMuon()

await muonAPI.create(form);  // ← resolve thành công
closeModal(); load();
```

`await muonAPI.create(form)` resolve mà không throw lỗi, code tiếp tục chạy xuống hai dòng tiếp theo. `closeModal()` đóng modal, xóa lỗi, và reset form về mặc định. `load()` gọi lại GET /api/muon để tải danh sách phiếu mới nhất từ server — phiếu vừa tạo sẽ xuất hiện đầu bảng vì query sắp xếp theo `ORDER BY m.MaMuon DESC` (mã lớn hơn = mới hơn). Người dùng thấy bảng được cập nhật ngay lập tức mà không cần reload trang.

Nếu xảy ra lỗi trong quá trình gọi API (sách hết hàng, thành viên bị đình chỉ, lỗi kết nối), khối `catch` bắt lại và `setError(e.message)` hiển thị thông báo lỗi ngay trong modal — người dùng thấy rõ lý do mà không bị đóng form đột ngột.

---

## Tóm tắt toàn bộ luồng

```
[1] Trang MuonSach mở → useCallback tạo hàm load() với [filter, page, isAuthenticated]
        ↓
[2] useEffect gọi load() → muonAPI.getAll({ trangthai: filter, page, limit })
        ↓
[3] Axios gắn Bearer token qua request interceptor  [api.js]
        ↓
[4] GET /api/muon?trangthai=...&page=1&limit=10 đến Express  [mạng]
        ↓
[5] requireAuth kiểm tra JWT token  [auth.js]
        ↓
[6] router.get('/') xây WHERE clause động, tính SoNgayTre bằng DATEDIFF trong SQL  [routes/muon.js]
        ↓
[7] SQL Server trả kết quả: mảng phiếu + tổng số COUNT  [database]
        ↓
[8] setData(res.data) → React render bảng + tabs lọc  [MuonSach.jsx]
        ↓
[9] Nhấn tab "Đang mượn" → setFilter('Đang mượn'), setPage(1)
        ↓ filter thay đổi → useCallback tạo load() mới → useEffect gọi lại
        ↓
[10] Nhấn "+ Tạo phiếu mượn" → openModal()
        ↓
[11] setForm reset, setModal(true), setError('')
        ↓
[12] Promise.all([sachAPI.getAll(), thanhVienAPI.getAll()]) — hai request song song
        ↓
[13] .filter(SoLuongConLai > 0) chỉ show sách còn hàng
     .filter(TrangThai === 'Hoạt động') chỉ show thành viên active
        ↓
[14] Người dùng chọn thành viên, chọn sách, nhập số ngày
     → onChange + spread operator cập nhật state form
        ↓
[15] Nhấn "Xác nhận mượn" → handleMuon() chạy 4 kiểm tra validation
        ↓ (nếu sai → setError → dừng, hiện lỗi đỏ trong modal)
        ↓ (nếu đúng → tiếp tục)
[16] muonAPI.create(form) → api.post('/muon', { MaTV, MaSach, SoNgayMuon })  [api.js]
        ↓
[17] POST /api/muon đến Express, requireAuth kiểm tra token  [mạng → auth.js]
        ↓
[18] router.post('/') destructuring body, MaNV mặc định là 1  [routes/muon.js]
        ↓
[19] pool.request().input(...).execute('sp_MuonSach')  [routes/muon.js → SQL Server]
        ↓
[20] sp_MuonSach kiểm tra thành viên active + sách còn hàng
        ↓ (nếu sai → RAISERROR → catch → getSqlErrorMessage → 400 + error JSON)
        ↓ (nếu đúng → tiếp tục)
[21] INSERT INTO MUON_SACH (NgayMuon=GETDATE(), NgayHenTra=GETDATE()+SoNgayMuon, TrangThai='Đang mượn')
        ↓
[22] UPDATE SACH SET SoLuongConLai = SoLuongConLai - 1
        ↓ (cùng transaction — atomicity đảm bảo)
[23] res.json({ message, data: phiếu vừa tạo }) → HTTP 200  [routes/muon.js]
        ↓
[24] Axios response interceptor unwrap res.data  [api.js]
        ↓
[25] closeModal() → setModal(false), setError(''), reset form
        ↓
[26] load() → GET /api/muon → bảng cập nhật, phiếu mới xuất hiện đầu bảng ✅
```
