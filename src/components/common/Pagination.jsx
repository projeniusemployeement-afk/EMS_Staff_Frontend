import "./Pagination.css";

export const STAFF_PAGE_SIZE = 10;

export default function Pagination({ page, pageCount, totalItems, pageSize = STAFF_PAGE_SIZE, onPageChange, label = "Records" }) {
  if (totalItems <= pageSize) return null;
  const safePageCount = Math.max(1, Number(pageCount) || 1);
  const safePage = Math.min(safePageCount, Math.max(1, Number(page) || 1));

  return <nav className="staff-pagination" aria-label={`${label} pagination`}>
    <span>Page {safePage} of {safePageCount}</span>
    <button className="staff-pagination-button staff-pagination-button--secondary" type="button" disabled={safePage <= 1} onClick={() => onPageChange(Math.max(1, safePage - 1))}>Previous</button>
    {Array.from({ length: safePageCount }, (_, index) => index + 1).map(number => <button key={number} className={`staff-pagination-button staff-pagination-button--page ${number === safePage ? "staff-pagination-button--primary" : "staff-pagination-button--secondary"}`} aria-current={number === safePage ? "page" : undefined} type="button" onClick={() => onPageChange(number)}>{number}</button>)}
    <button className="staff-pagination-button staff-pagination-button--secondary" type="button" disabled={safePage >= safePageCount} onClick={() => onPageChange(Math.min(safePageCount, safePage + 1))}>Next</button>
  </nav>;
}
