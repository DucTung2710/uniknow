import React, { useState } from 'react';
import { MathFormula } from './MathFormula';
import { playMechanicalClick } from '../../utils/soundEffects';
import {
  K12_LEVEL_OPTIONS,
  filterPeriodicElements,
  filterK12Formulas,
  filterPhysicsConstants,
  type K12FormulaLevel,
  type K12FormulaTab,
} from '../../data/k12FormulaCatalog';

const FORMULA_TABS: { id: K12FormulaTab; label: string }[] = [
  { id: 'periodic', label: '🧪 Bảng Tuần Hoàn Hóa Học' },
  { id: 'math', label: '📐 Toán Học (1–12)' },
  { id: 'physics', label: '⚡ Vật Lí & Hằng Số' },
  { id: 'chemistry', label: '⚗️ Hóa Học (8–12)' },
];

// ============================================================================
// UiverseFormulaSheetDrawer — Sổ Tay Công Thức & Hằng Số Toàn Diện Lớp 1–12
// ============================================================================
export const UiverseFormulaSheetDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<K12FormulaTab>('periodic');
  const [level, setLevel] = useState<K12FormulaLevel>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoomPercent, setZoomPercent] = useState<80 | 100 | 125>(100);

  if (!isOpen) return null;

  const filteredElements = filterPeriodicElements(searchQuery);
  const filteredMath = filterK12Formulas({ level, subject: 'math', query: searchQuery });
  const filteredPhysicsFormulas = filterK12Formulas({
    level,
    subject: 'physics',
    query: searchQuery,
  });
  const filteredPhysicsConstants = filterPhysicsConstants({ level, query: searchQuery });
  const filteredChemistry = filterK12Formulas({
    level,
    subject: 'chemistry',
    query: searchQuery,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sổ Tay Công Thức và Hằng Số Toàn Diện Từ Lớp 1 Đến Lớp 12"
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 dark:bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl bg-[#FFFDF9] dark:bg-[#18181B] border-l border-[#E6E0D4] dark:border-[#27272A] h-full flex flex-col justify-between overflow-y-auto p-5 sm:p-6 shadow-2xl text-[#1C1917] dark:text-[#F4F4F5]">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6E0D4] dark:border-[#27272A]">
            <div>
              <div className="text-[11px] font-mono text-[#059669] dark:text-[#34D399] font-bold">
                ✓ TRA CỨU NỘI BỘ HỢP LỆ — KHÔNG BỊ TÍNH LÀ RỜI TAB PHÒNG THI
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5] mt-0.5">
                Sổ Tay Công Thức &amp; Hằng Số Toàn Diện Từ Lớp 1 Đến Lớp 12
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {([80, 100, 125] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setZoomPercent(pct)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                    zoomPercent === pct
                      ? 'bg-[#F97316] text-white border-[#F97316]'
                      : 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#57534E] dark:text-[#A1A1AA] border-[#E6E0D4] dark:border-[#3F3F46] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-mono text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#F3EFE6] dark:hover:bg-[#27272A] transition-colors cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>
          </div>

          {/* Search Bar + K-12 Grade Level Filter */}
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A]">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm công thức, ký hiệu hoặc hằng số"
              placeholder="🔍 Tìm nhanh theo tên công thức, ký hiệu (VD: Heron, Vi-ét, Planck, 24.79, mol, hình tròn)..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#DFD7C8] dark:border-[#3F3F46] text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-[#686259] dark:placeholder:text-[#A1A1AA] focus:border-[#F97316] outline-none"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono font-bold text-[#57534E] dark:text-[#A1A1AA] mr-1">
                CẤP HỌC:
              </span>
              {K12_LEVEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLevel(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    level === opt.id
                      ? 'bg-[#F97316] text-white border-[#F97316]'
                      : 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#57534E] dark:text-[#D4D4D8] border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F97316]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Subject Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#F3EFE6] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] w-full">
            {FORMULA_TABS.map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setTab(t.id);
                  }}
                  className={`flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#F97316] dark:text-[#FB923C] shadow-sm border border-[#E6E0D4] dark:border-[#3F3F46]'
                      : 'text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto pb-2" style={{ fontSize: `${zoomPercent}%` }}>
            {/* TAB 1: PERIODIC TABLE */}
            {tab === 'periodic' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-2">
                {filteredElements.length === 0 ? (
                  <div className="col-span-full text-center py-6 text-xs text-[#57534E]">
                    Không tìm thấy nguyên tố khớp từ khóa “{searchQuery}”.
                  </div>
                ) : (
                  filteredElements.map((el) => (
                    <div
                      key={el.z}
                      className="p-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] hover:border-[#F97316] transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
                        <span>
                          Z={el.z} · {el.groupLabel}
                        </span>
                        <span>M={el.m}</span>
                      </div>
                      <div className="text-lg font-extrabold text-[#F97316] dark:text-[#FB923C] mt-0.5">
                        {el.sym}{' '}
                        <span className="text-xs font-normal text-[#1C1917] dark:text-[#F4F4F5]">
                          {el.viName}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-[#C2410C] dark:text-[#FDBA74] mt-0.5">
                        {el.cfg} · Hóa trị {el.valence}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: MATHEMATICS GRADES 1-12 */}
            {tab === 'math' && (
              <div className="space-y-3 pt-2">
                {filteredMath.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#57534E]">
                    Không tìm thấy công thức Toán khớp bộ lọc hiện tại.
                  </div>
                ) : (
                  filteredMath.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                          {item.topic.toUpperCase()} — {item.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/25 text-[#C2410C] dark:text-[#FDBA74] font-mono text-[10px] font-bold">
                          {item.gradeRange}
                        </span>
                      </div>
                      <div className="text-[#F97316] dark:text-[#FB923C]">
                        <MathFormula tex={item.tex} displayMode />
                      </div>
                      <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                        {item.note}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 3: PHYSICS CONSTANTS + FORMULAS GRADES 6-12 */}
            {tab === 'physics' && (
              <div className="space-y-4 pt-2">
                {level === 'TIEU_HOC' ? (
                  <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Môn Vật Lí chuyên sâu bắt đầu từ cấp THCS (Lớp 6–9) và THPT (Lớp 10–12). Hãy
                    chọn <strong>THCS (Lớp 6–9)</strong>, <strong>THPT (Lớp 10–12)</strong> hoặc{' '}
                    <strong>Tất cả (Lớp 1–12)</strong> ở bộ lọc phía trên.
                  </div>
                ) : (
                  <>
                    {filteredPhysicsConstants.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-mono font-extrabold text-[#F97316] dark:text-[#FB923C]">
                          HẰNG SỐ VẬT LÍ CHUẨN QUỐC TẾ ({filteredPhysicsConstants.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {filteredPhysicsConstants.map((c) => (
                            <div
                              key={c.id}
                              className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                                  {c.name}
                                </span>
                                <span className="font-mono text-[10px] text-[#78716C] dark:text-[#A1A1AA]">
                                  {c.gradeRange}
                                </span>
                              </div>
                              <div className="text-[#F97316] dark:text-[#FB923C] overflow-x-auto">
                                <MathFormula tex={c.tex} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {filteredPhysicsFormulas.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-xs font-mono font-extrabold text-[#F97316] dark:text-[#FB923C]">
                          CÔNG THỨC VẬT LÍ THEO CHUYÊN ĐỀ ({filteredPhysicsFormulas.length})
                        </div>
                        {filteredPhysicsFormulas.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                                {item.topic.toUpperCase()} — {item.title}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/25 text-[#C2410C] dark:text-[#FDBA74] font-mono text-[10px] font-bold">
                                {item.gradeRange}
                              </span>
                            </div>
                            <div className="text-[#F97316] dark:text-[#FB923C]">
                              <MathFormula tex={item.tex} displayMode />
                            </div>
                            <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                              {item.note}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* TAB 4: CHEMISTRY FORMULAS GRADES 8-12 */}
            {tab === 'chemistry' && (
              <div className="space-y-3 pt-2">
                {level === 'TIEU_HOC' ? (
                  <div className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Công thức tính toán Hóa Học bắt đầu từ Lớp 8 (THCS) đến Lớp 12 (THPT). Vui lòng
                    chọn <strong>THCS (Lớp 6–9)</strong>, <strong>THPT (Lớp 10–12)</strong> hoặc{' '}
                    <strong>Tất cả (Lớp 1–12)</strong>.
                  </div>
                ) : filteredChemistry.length === 0 ? (
                  <div className="text-center py-6 text-xs text-[#57534E]">
                    Không tìm thấy công thức Hóa Học khớp bộ lọc hiện tại.
                  </div>
                ) : (
                  filteredChemistry.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#27272A] border border-[#E6E0D4] dark:border-[#3F3F46] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
                          {item.topic.toUpperCase()} — {item.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] dark:bg-[#F97316]/25 text-[#C2410C] dark:text-[#FDBA74] font-mono text-[10px] font-bold">
                          {item.gradeRange}
                        </span>
                      </div>
                      <div className="text-[#F97316] dark:text-[#FB923C]">
                        <MathFormula tex={item.tex} displayMode />
                      </div>
                      <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                        {item.note}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-[#E6E0D4] dark:border-[#27272A] text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
          Sổ tay công thức &amp; hằng số tích hợp toàn diện Lớp 1–12 chuẩn GDPT 2018 (KaTeX sắc
          nét).
        </div>
      </div>
    </div>
  );
};
