# SEO cho deeplearning.ap.vn

## Phương án router

Giữ hash routing của ứng dụng để bảo toàn OAuth Google, phân quyền, phòng thi và liên kết trực tiếp tới môn học / Python Lab. Đổi toàn bộ sang History API sẽ tác động nhiều luồng hơn phạm vi SEO hiện tại. Backend Express đã có SPA fallback; chưa cần thêm cấu hình Cloudflare Pages, Netlify hay Vercel cho VPS hiện tại.

Trang gốc là giới thiệu công khai cho khách, không yêu cầu đăng nhập. Nội dung HTML ban đầu trong `index.html` cung cấp thông tin cơ bản trước khi JavaScript tải; khi React khởi động, trang giới thiệu tiếp tục hiển thị tên miền, đối tượng THPT và liên kết công khai tương ứng.

Các tài liệu công khai bổ sung dùng URL không có fragment, có nội dung riêng, title / description / Open Graph và canonical riêng:

- `https://deeplearning.ap.vn/`
- `https://deeplearning.ap.vn/gioi-thieu/`
- `https://deeplearning.ap.vn/phong-lab/`
- `https://deeplearning.ap.vn/kho-de-tham-khao/`
- `https://deeplearning.ap.vn/chuyen-de-cong-thuc/`
- `https://deeplearning.ap.vn/dau-tri-1-1/`

Đây là trang giới thiệu các chức năng thật; nút mở ứng dụng dẫn tới URL hash hiện có. Sitemap chỉ khai báo các URL tài liệu công khai, không liệt kê hash, trang quản trị, tài khoản hay dữ liệu học sinh.

Không dùng redirect tự động từ tài liệu công khai sang hash: Google và người dùng phải đọc được nội dung trên URL được khai báo. Express phục vụ các tệp SEO trước SPA fallback trong cả dev và production; URL giới thiệu thiếu slash được chuẩn hóa bằng 301. Bản production đọc từ `dist`, bản dev đọc từ `public`. Khi deploy cần chạy lại build và khởi động lại Node/PM2 để nhận các route mới.

## Nhận diện thương hiệu

`WebSite` JSON-LD ở trang chủ dùng tên `DeepLearning`, tên thay thế `DeepLearning THPT` và `deeplearning.ap.vn`, URL / `@id` cùng tên miền. Nội dung tập trung vào học sinh lớp 10–12, lab mô phỏng, kho đề, chuyên đề công thức và đấu trí 1-1. Không khai báo quan hệ `sameAs` với các tổ chức không thuộc sản phẩm, không tự nhận là trường học hay đơn vị cấp chứng chỉ.

Thẻ `keywords` được thêm theo yêu cầu nhưng Google không dùng thẻ này để xếp hạng. Open Graph phục vụ nhận diện/chia sẻ và dữ liệu cấu trúc hỗ trợ hiểu website; không có bảo đảm về tên hiển thị, thứ hạng hay việc được trích trong AI Overviews.

## Robots và bảo vệ dữ liệu

`public/robots.txt` cho phép thu thập trang công khai, chặn `/admin` và các thư mục backend / dữ liệu riêng, trỏ tới sitemap đúng tên miền. Robots không phải cơ chế bảo mật. Fragment `/#/admin` không được gửi tới máy chủ nên không thể chặn riêng bằng quy tắc `/admin`; quyền truy cập tiếp tục do xác thực phía máy chủ đảm nhiệm.

## Xác minh sau triển khai

1. Mở `/robots.txt`: phải là văn bản có `Sitemap: https://deeplearning.ap.vn/sitemap.xml`.
2. Mở `/sitemap.xml`: phải là XML với 6 URL ở trên; không phải trang giao diện React.
3. Kiểm tra mã nguồn trang chủ có title, description, canonical, `WebSite` JSON-LD và nội dung `<h1>` tĩnh.
4. Mở từng URL trong sitemap bằng cửa sổ chưa đăng nhập và khi tắt JavaScript.
5. Trong Google Search Console, thêm tài sản **Tiền tố URL** `https://deeplearning.ap.vn/` và chọn **Tệp HTML** khi không quản lý DNS. Tệp do chủ website cung cấp được giữ nguyên tại `public/google922cac4cc7c5b9ca.html`; build sao chép vào gốc `dist`. Sau khi cập nhật VPS, URL `https://deeplearning.ap.vn/google922cac4cc7c5b9ca.html` phải trả HTTP 200 với đúng nội dung `google-site-verification: google922cac4cc7c5b9ca.html`, không phải giao diện React hay trang đăng nhập. Khi đó bấm **Xác minh** trong Search Console; giữ lại tệp sau khi xác minh. Tài sản loại **Miền** vẫn cần xác minh DNS.
6. Sau khi xác minh thành công, gửi `https://deeplearning.ap.vn/sitemap.xml` và dùng URL Inspection kiểm tra trang chủ cùng một trang giới thiệu. Việc thêm tệp vào mã nguồn chưa xác nhận Google đã hoàn tất xác minh tài khoản.

```bash
npm run test:seo
npm run lint
npm run build
```

## Tài liệu tham khảo

- [Google: JavaScript SEO và URL không dùng fragments](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google: xây dựng sitemap với URL canonical tuyệt đối](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google: tên website và WebSite structured data](https://developers.google.com/search/docs/appearance/site-names)
- [Google: các meta tag được hỗ trợ; keywords không dùng để xếp hạng](https://developers.google.com/search/docs/crawling-indexing/special-tags)
- [Google: AI features và điều kiện hiển thị](https://developers.google.com/search/docs/appearance/ai-features)
- [Google: xác minh quyền sở hữu bằng tệp HTML hoặc DNS](https://support.google.com/webmasters/answer/9008080?hl=vi)
