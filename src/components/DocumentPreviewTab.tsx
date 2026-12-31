import { FileDown, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DayKey, ParsedSheetData, StaffScheduleRow } from '../types/schedule';
import { ALL_DAYS_ORDER } from '../utils/sheetParser';
import {
  exportScheduleToWordDoc,
  splitDocumentTitleLines,
  type DocumentExportConfig,
} from '../utils/wordExport';

interface DocumentPreviewTabProps {
  data: ParsedSheetData;
}

function renderDocCellContent(staff: StaffScheduleRow, dayKey: DayKey) {
  const cell = staff.cellsByDay[dayKey];
  if (!cell) return null;

  const hasAny =
    cell.morning.length > 0 || cell.afternoon.length > 0 || cell.fullDay.length > 0;
  if (!hasAny) return null;

  return (
    <div className="space-y-1 text-[11pt] leading-[1.35]">
      {cell.morning.length > 0 && (
        <div>
          <span className="font-bold">Sáng: </span>
          {cell.morning.join('; ')}
        </div>
      )}
      {cell.afternoon.length > 0 && (
        <div>
          <span className="font-bold">Chiều: </span>
          {cell.afternoon.join('; ')}
        </div>
      )}
      {cell.fullDay.length > 0 && <div>{cell.fullDay.join('; ')}</div>}
    </div>
  );
}

export function DocumentPreviewTab({ data }: DocumentPreviewTabProps) {
  const [config, setConfig] = useState<DocumentExportConfig>(() => ({
    department: data.metadata.department || 'PHÒNG VĂN HÓA - XÃ HỘI',
    docNumber: data.metadata.docNumber,
    issuedLine: data.metadata.issuedLine,
    title: data.metadata.title,
    subtitle: data.metadata.subtitle,
    signerTitle: data.metadata.signerTitle,
    signerName: data.metadata.signerName,
    orientation: 'landscape',
  }));

  useEffect(() => {
    setConfig((prev) => ({
      ...prev,
      department: data.metadata.department || 'PHÒNG VĂN HÓA - XÃ HỘI',
      docNumber: data.metadata.docNumber,
      issuedLine: data.metadata.issuedLine,
      title: data.metadata.title,
      subtitle: data.metadata.subtitle,
      signerTitle: data.metadata.signerTitle,
      signerName: data.metadata.signerName || prev.signerName,
    }));
  }, [data]);

  const daysToDisplay =
    data.dayColumns.length > 0
      ? data.dayColumns
      : ALL_DAYS_ORDER.slice(0, 6).map((d) => ({
          key: d.key,
          label: d.label,
          dateHint: '',
          colIndices: [],
        }));

  const titleLines = splitDocumentTitleLines(
    config.title,
    config.subtitle,
    data.sheetName,
    daysToDisplay,
  );

  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportWord = () => {
    exportScheduleToWordDoc(data, config);
  };

  return (
    <div className="space-y-5">
      <style>{`
        @media print {
          @page {
            size: A4 ${config.orientation};
            margin: 12mm 14mm;
          }
        }
      `}</style>

      {/* Configuration Toolbar */}
      <div className="no-print gov-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Cấu hình thể thức văn bản hành chính
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Chuẩn thể thức Nghị định 30/2020/NĐ-CP · Tùy chỉnh thông tin ban hành trước khi in hoặc xuất Word
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Khổ giấy in"
              className="inline-flex items-center gap-1 rounded-full bg-[#E2ECF2] p-1 border border-[#C3D5E3] shadow-inner"
            >
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, orientation: 'landscape' }))}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                  config.orientation === 'landscape'
                    ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                    : 'pill-glow border border-transparent text-slate-600'
                }`}
              >
                A4 Ngang
              </button>
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, orientation: 'portrait' }))}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                  config.orientation === 'portrait'
                    ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                    : 'pill-glow border border-transparent text-slate-600'
                }`}
              >
                A4 Dọc
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="btn-glow-neutral inline-flex h-10 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F4C5C] whitespace-nowrap shrink-0 hover:bg-[#F0FDFA] shadow-xs"
            >
              <Printer className="h-4 w-4 text-[#0F4C5C]" aria-hidden="true" />
              In / Xuất PDF
            </button>

            <button
              type="button"
              onClick={handleExportWord}
              className="btn-glow-primary inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F4C5C] px-4.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-sm hover:bg-[#115E59]"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Xuất file Word (.doc)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="doc-department" className="block text-xs font-semibold text-slate-700">
              Đơn vị ban hành (dưới UBND xã)
            </label>
            <input
              id="doc-department"
              type="text"
              title={config.department || ''}
              value={config.department || ''}
              onChange={(e) => setConfig((c) => ({ ...c, department: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] font-medium text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="doc-number" className="block text-xs font-semibold text-slate-700">
              Số thông báo
            </label>
            <input
              id="doc-number"
              type="text"
              title={config.docNumber}
              value={config.docNumber}
              onChange={(e) => setConfig((c) => ({ ...c, docNumber: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="doc-issued" className="block text-xs font-semibold text-slate-700">
              Địa danh, ngày ban hành
            </label>
            <input
              id="doc-issued"
              type="text"
              title={config.issuedLine}
              value={config.issuedLine}
              onChange={(e) => setConfig((c) => ({ ...c, issuedLine: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="doc-subtitle" className="block text-xs font-semibold text-slate-700">
              Tiêu đề lịch tuần
            </label>
            <input
              id="doc-subtitle"
              type="text"
              title={config.subtitle}
              value={config.subtitle}
              onChange={(e) => setConfig((c) => ({ ...c, subtitle: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="doc-signer-title" className="block text-xs font-semibold text-slate-700">
              Chức danh người ký
            </label>
            <input
              id="doc-signer-title"
              type="text"
              title={config.signerTitle}
              value={config.signerTitle}
              onChange={(e) => setConfig((c) => ({ ...c, signerTitle: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="doc-signer-name" className="block text-xs font-semibold text-slate-700">
              Họ tên lãnh đạo ký
            </label>
            <input
              id="doc-signer-name"
              type="text"
              title={config.signerName}
              placeholder="Nhập họ tên người ký..."
              value={config.signerName}
              onChange={(e) => setConfig((c) => ({ ...c, signerName: e.target.value }))}
              className="field-glow h-10.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[13.5px] text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Desk Backdrop & Realistic A4 Sheet Preview */}
      <div className="print-desk-surface overflow-x-auto rounded-2xl bg-slate-300/65 border border-[#B8CBD9] shadow-inner p-4 sm:p-8 lg:p-10">
        <div
          className={`print-only-container font-doc mx-auto bg-white text-black shadow-2xl border border-slate-200 p-6 sm:p-10 lg:p-12 ${
            config.orientation === 'landscape' ? 'min-w-[820px] max-w-[1120px]' : 'min-w-[640px] max-w-[794px]'
          }`}
        >
          {/* Official Header Block */}
          <div className="grid grid-cols-12 gap-4 mb-6 text-center items-start">
            <div className="col-span-5">
              <div className="text-[12pt] leading-snug">{data.metadata.parentAgency}</div>
              <div className="text-[12pt] font-bold leading-snug">
                {config.department || data.metadata.department}
              </div>
              <div className="mx-auto mt-1 mb-2 w-28 border-b border-black" />
              <div className="text-[12pt]">{config.docNumber}</div>
            </div>

            <div className="col-span-7">
              <div className="text-[12pt] font-bold leading-snug">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="text-[13pt] font-bold leading-snug">
                Độc lập - Tự do - Hạnh phúc
              </div>
              <div className="mx-auto mt-1 mb-2 w-40 border-b border-black" />
              <div className="text-[12pt] italic">{config.issuedLine}</div>
            </div>
          </div>

          {/* Document Title (3 distinct centered lines) */}
          <div className="text-center w-full max-w-full mb-5 space-y-1">
            <div className="w-full max-w-full whitespace-normal break-words text-[15pt] font-bold uppercase tracking-wide leading-tight">
              {titleLines.line1}
            </div>
            <div className="w-full max-w-full whitespace-normal break-words text-[13pt] font-bold uppercase leading-snug">
              {titleLines.line2}
            </div>
            {titleLines.line3 && (
              <div className="w-full max-w-full whitespace-normal break-words text-[12pt] italic leading-snug">
                {titleLines.line3}
              </div>
            )}
          </div>

          {/* Official Bordered Table */}
          <table className="w-full border-collapse border border-black text-left mb-6">
            <thead>
              <tr className="bg-slate-100 print:bg-transparent">
                <th className="border border-black px-2 py-2 text-center text-[11pt] font-bold w-10">
                  STT
                </th>
                <th className="border border-black px-2.5 py-2 text-[11pt] font-bold w-40">
                  Họ và tên / Chức vụ
                </th>
                {data.layoutMode === 'raw' ? (
                  data.tableHeaders.map((h, idx) => (
                    <th key={idx} className="border border-black px-2 py-2 text-center text-[11pt] font-bold">
                      {h}
                    </th>
                  ))
                ) : (
                  daysToDisplay.map((day) => (
                    <th key={day.key} className="border border-black px-2 py-2 text-center text-[11pt] font-bold">
                      <div>{day.label}</div>
                      {day.dateHint && (
                        <div className="font-normal text-[10pt]">({day.dateHint})</div>
                      )}
                    </th>
                  ))
                )}
                {data.layoutMode !== 'raw' && data.notesColumnLabel && (
                  <th className="border border-black px-2 py-2 text-center text-[11pt] font-bold">
                    {data.notesColumnLabel}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {data.layoutMode === 'raw' ? (
                data.rawTableRows.map((row, rIdx) => (
                  <tr key={rIdx} className="print-break-inside-avoid">
                    <td className="border border-black px-2 py-1.5 text-center align-top text-[11pt]">
                      {rIdx + 1}
                    </td>
                    <td className="border border-black px-2 py-1.5 align-top text-[11pt]" />
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="border border-black px-2 py-1.5 align-top text-[11pt] whitespace-pre-line"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              ) : data.staffList.length === 0 ? (
                <tr>
                  <td
                    colSpan={daysToDisplay.length + (data.notesColumnLabel ? 3 : 2)}
                    className="border border-black px-4 py-6 text-center text-[11pt] italic"
                  >
                    Chưa có dữ liệu lịch công tác trong tuần này.
                  </td>
                </tr>
              ) : (
                data.staffList.map((staff, idx) => (
                  <tr key={staff.id} className="print-break-inside-avoid">
                    <td className="border border-black px-2 py-2 text-center align-top text-[11pt] tabular-nums">
                      {staff.stt || idx + 1}
                    </td>
                    <td className="border border-black px-2.5 py-2 align-top text-[11pt]">
                      <div className="font-bold">{staff.name}</div>
                      {staff.role && (
                        <div className="text-[10.5pt] italic mt-0.5">{staff.role}</div>
                      )}
                    </td>
                    {daysToDisplay.map((day) => (
                      <td key={day.key} className="border border-black px-2 py-2 align-top">
                        {renderDocCellContent(staff, day.key)}
                      </td>
                    ))}
                    {data.notesColumnLabel && (
                      <td className="border border-black px-2 py-2 align-top text-[11pt] whitespace-pre-line">
                        {staff.notes}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Official Footer */}
          <div className="grid grid-cols-12 gap-6 pt-2 print-break-inside-avoid">
            <div className="col-span-7 text-[11pt] leading-relaxed">
              <div className="font-bold italic">Nơi nhận:</div>
              {data.metadata.recipients.map((rec, i) => (
                <div key={i}>- {rec}</div>
              ))}
            </div>

            <div className="col-span-5 text-center">
              <div className="text-[12pt] font-bold uppercase">{config.signerTitle}</div>
              <div className="h-20" />
              <div className="text-[12pt] font-bold">
                {config.signerName || ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
