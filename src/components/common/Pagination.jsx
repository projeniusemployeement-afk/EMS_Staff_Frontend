import "./Pagination.css";

export const STAFF_PAGE_SIZE = 10;

export default function Pagination({ page, pageCount, totalItems, pageSize = STAFF_PAGE_SIZE, onPageChange, label = "Records" }) {
  if (totalItems <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);

  return <nav className="staff-pagination" aria-label={`${label} pagination`}>
    <span className="staff-pagination-range">Showing {start}–{end} of {totalItems}</span>
    <div className="staff-pagination-controls">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">Previous</button>
      {pages.map(number => <button type="button" key={number} onClick={() => onPageChange(number)} aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined} className={number === page ? "is-current" : ""}>{number}</button>)}
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount} aria-label="Next page">Next</button>
    </div>
  </nav>;
}
