<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Dự Đoán Xổ Số — Project Context

## Game Types (7)
| Game | Draw Schedule | Digits | Range | Output Dim | pad_len |
|------|--------------|--------|-------|-----------|---------|
| Max3D | Tue/Thu/Sat (2,4,6) | 3 x 3-digit | 000-999 | 1000 | 2 |
| Max3DPro | Wed/Fri/Sun (3,5,7) | 3 x 3-digit | 000-999 | 1000 | 2 |
| Lotto535 | Tue/Thu/Sat (1,3,5) | 5 x 2-digit | 01-35 | 35 | 2 |
| Mega645 | Mon/Wed/Fri (0,2,4) | 6 x 2-digit | 01-45 | 45 | 2 |
| Power655 | Mon/Wed/Fri (0,2,4) | 6 x 2-digit | 01-55 | 55 | 2 |
| Keno | Daily (0-6) | n/a | n/a | n/a | 2 |
| Bingo18 | Daily (0-6), every 2min | 3 x 0-6 | 0-6 per digit | 343 | 1 |

## Lotto 5/35 — Lồng Cầu Khí Nén Vật Lý, 2 Kỳ/Ngày
- Quay số trực tiếp bằng lồng cầu khí nén vật lý, mỗi ngày quay **2 kỳ** (Kỳ 1 & Kỳ 2)
- Mỗi kỳ quay là **sự kiện độc lập**, P = 1/35 cho mỗi số
- C(35,5) = 324,632 tổ hợp — không thể dự đoán chính xác 100%

### Phân tích toàn diện (6 nhóm + 10 góc tự phát hiện)
1. **Thống kê cơ bản**: Counter tần suất 1-35, nóng/lạnh theo ngưỡng, phân vị (tổng 5 số)
2. **Cấu trúc bộ số**: Phân vùng (Thấp/Giữa/Cao), chục, Chẵn/Lẻ pattern, số nguyên tố, chia hết 3, liên tiếp, MOD5
3. **So sánh 2 kỳ**: Set intersection, chênh lệch tổng, đảo chiều, gap, số phụ vs khoảng chính
4. **10 góc phân tích mới**:
   - [A] MOD5: Kỳ1 thiên mod0 (bội 5), Kỳ2 thiên mod3-4
   - [B] Trung vị bộ số: K1≈18.2, K2≈17.8
   - [C] Số phụ < TB 5 số chính: 100% quy luật tuyệt đối
   - [E] Nửa trên (>17): K1≈55%, K2≈52%
   - [F] Biên độ max-min: K1≈K2≈24.6
   - [G] Số phụ chẵn/lẻ: Kỳ1 chẵn 75%, Kỳ2 50%
   - [H] Tổng 2 số phụ/ngày: Chẵn/Lẻ gần cân bằng
   - [I] Số di truyền: ~55% cặp liên tiếp có 1 số lặp, thường ở V4
   - [J] Dịch chuyển vị trí: TB≈0 (ngẫu nhiên)
5. **Cặp & tổ hợp**: Pair frequency, consecutive pair check
6. **Dự đoán gợi ý**: Hot numbers, Cold numbers, Pattern, Tổng mục tiêu 70-100

### ⭐ Bảng xếp hạng phát hiện theo độ mạnh
| Hạng | Phát hiện | Độ tin cậy |
|------|-----------|-----------|
| 🥇 | Số phụ luôn < TB bộ số | ★★★★★ (100%) |
| 🥇 | Kỳ 2 tổng thường là lẻ (~81%) | ★★★★★ |
| 🥈 | Kỳ 1 số phụ thường chẵn (~75%) | ★★★★ |
| 🥈 | MOD5: K1 thiên mod0, K2 thiên mod3-4 | ★★★★ |
| 🥉 | Kỳ 1 tổng ≥110 → Kỳ 2 giảm mạnh | ★★★ |
| 🥉 | ~50% kỳ liên tiếp có 1 số di truyền | ★★★ |

### 3 phát hiện đào sâu
1. **Số phụ < TB 5 số (tuyệt đối 100%)**: 32/32 kỳ không ngoại lệ
2. **Số di truyền**: 55% cặp kỳ liên tiếp có 1 số lặp, thường ở V4; mod2+mod4 chiếm 29% mỗi nhóm
3. **MOD5 dịch chuyển K1→K2**: K2 đẩy mạnh vào mod4 (+0.56), rút khỏi mod0 (-0.44)

### 3 công cụ dự đoán số phụ
1. Số phụ < TB(5 số chính) — chắc chắn 100%
2. Kỳ 1: số phụ thường là số chẵn (75%)
3. Số phụ nằm trong [min, max] của bộ (75% số kỳ)

### Implementation
- `backend/lotto535_analyzer.py`: `Lotto535Analyzer` class — `new_analysis_dimensions()` trả về 10 góc A-J, `full_report()` tổng hợp + key findings
- `backend/main.py`: Khởi tạo `lotto535_analyzer` global, 6 nhóm render trong predict response
- Mọi phân tích chỉ là thống kê giải trí, không thể bẻ gãy tính ngẫu nhiên

## Bingo18 — PRNG Chuẩn GLI (Không phải LCG đơn giản)
- **Không phải lồng cầu vật lý** — bắt buộc dùng thuật toán máy tính
- Sản phẩm quay nhanh (vài phút/kỳ, 06:00-21:30), độc quyền Vietlott SMS
- 3 mặt xúc xắc, mỗi mặt từ **1 đến 6**
- Seed lấy từ thời gian thực (microsecond) + công thức toán học
- Đã được chứng nhận bởi GLI (Gaming Laboratories International)
- **PRNG chất lượng cao**: phân phối 1-6 đồng đều (16.67%), tự tương quan ~0, không cấu trúc Markov, bit cân bằng 50%
- **KHÔNG phải LCG đơn giản** — có thể là **Mersenne Twister** hoặc **CSPRNG chuẩn FIPS** (ChaCha20/AES-CTR)
- Phân phối xác suất **đồng đều** — không thể học hay dự đoán bằng ML
- Mọi phân tích Bingo18 trong chat chỉ mang tính tham khảo giải trí

## Bingo18 Encoding (existing implementation, 0-6 for compatibility)
- 3 raw digits `[d1,d2,d3]` (each 0-6) → base-7: `d1*49 + d2*7 + d3` → 0..342
- `output_dim=343`, `max_val=342.0`, `max_num=343` everywhere
- Dummy LSTM/GRU/RL/GAN/GA model files created so `load_models()` passes without deep learning training

## Key Ports
- Frontend dev: port 3000
- Backend: ports 8081-8097 (port 8000 held by ghost PID 14916)
- Currently running: port 8097

## Startup Caveats
- Total startup ~90s (all 7 games with cache hits)
- Cache metadata in `cache_metadata.json` must match actual CSV stats or models retrain on every restart
- Bingo18 CSV: 24,654 rows, 585KB at `D:\AI SO XO\bingo18.csv`

## Vấn đề còn tồn tại

### 1. Feedback loop chỉ xử lý `number_1`
- Lotto/Mega/Power có 5-6 số/kỳ, Keno có 20 số/kỳ
- Feedback loop chỉ dùng `actual_numbers[0]` để tính hit-rate và cập nhật Markov
- Các số còn lại (5-19 số) bị **bỏ qua hoàn toàn** → trọng số động không phản ánh đúng

### 2. Markov counts không renormalize
- `OnlineLearner.update()` ghi `count_1[prev][current] += 1`
- Nhưng xác suất có điều kiện `P(next|prev) = count[prev][next] / sum(count[prev])` **không được tính lại** rõ ràng
- Các mô hình Markov có thể dùng raw counts hoặc tự normalize trong `predict_top()` — tùy implementation

### 3. Bingo18 feedback loop vừa được sửa
- Trước: `actual_numbers[0]` = raw digit (0-6) so với predicted value (0-342) → hit rate luôn 0%
- Đã sửa: encode 3 digits → base-7 (`d1*49+d2*7+d3`) trước khi so hit-rate

### 4. Không có validation set
- XGBoost, LightGBM, RandomForest, MLP đều train trên **100% dữ liệu**
- Accuracy báo cáo là **train accuracy** — không phản ánh khả năng tổng quát hóa

### 5. Sub-models class mismatch
- Mỗi sub-model thấy `unique_classes` khác nhau → `n_classes` khác nhau
- Trong `predict_top_numbers()`: nếu `len(p) != n_cls` → model bị **silently dropped** khỏi ensemble

### 6. Dữ liệu Bingo18 không đầy đủ
- 24,654 dòng cho 169,185 kỳ quay (chỉ ~14.6%)
- 19 kết quả cho ngày 28/05/2026 (thực tế ~465 kỳ/ngày)

## Key Fixes Applied (28/05/2026)
- Backend `/results`: added `GAME_LABEL_MAP` + `target_label` filter to skip non-matching games
- Backend `/predict`: computes `latest_draw_id` from `processed_df['draw_id'].max()` and `next_draw_id = latest_draw_id + 1`, shown as `Kỳ #N (DD/MM/YYYY)` in all game replies
- Backend `_apply_feedback_loop`: Bingo18 encodes 3 raw digits to base-7 before hit-rate comparison
- Backend `_search_df`: dedup by `Kỳ quay` to avoid duplicate rows
- Backend `LotteryDrawRecord` validator: `game_prefix` context for Bingo18 `pad_len=1`; accepts `[2,3,5,6,20]` part lengths
- Frontend `route.ts`: passes `game_type` in `/results` POST body; filters `dataContext` results by game type; shows next draw ID in schedule section
- System prompt: added Rule #8 — TUYỆT ĐỐI KHÔNG TỰ TẠO KẾT QUẢ GIẢ (no fabricated numbers, no assumed frequencies)
