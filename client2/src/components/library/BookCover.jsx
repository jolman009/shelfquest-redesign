import React from 'react';
import { BookOpenText } from 'lucide-react';

const coverVariant = (book) => {
  const seed = `${book?.title || ''}:${book?.author || ''}`;
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = ((hash << 5) - hash + seed.charCodeAt(index)) | 0;
  }
  return Math.abs(hash) % 5;
};

const initials = (title = '') => title
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((word) => word[0]?.toUpperCase())
  .join('') || 'SQ';

const BookCover = ({ book, className = '', eager = false }) => {
  const coverUrl = book?.cover_url || book?.coverUrl || book?.cover;

  if (coverUrl) {
    return (
      <span className={`phase2-book-cover ${className}`.trim()}>
        <img src={coverUrl} alt="" loading={eager ? 'eager' : 'lazy'} />
      </span>
    );
  }

  return (
    <span
      className={`phase2-book-cover phase2-book-cover--missing phase2-book-cover--variant-${coverVariant(book)} ${className}`.trim()}
      data-testid="missing-book-cover"
      aria-hidden="true"
    >
      <span className="phase2-book-cover__mark"><BookOpenText size={18} /></span>
      <span className="phase2-book-cover__initials">{initials(book?.title)}</span>
      <span className="phase2-book-cover__rule" />
    </span>
  );
};

export default BookCover;
