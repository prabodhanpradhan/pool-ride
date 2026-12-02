import { useState } from 'react';
import type { FaqItem } from '../../content/faq';
import { Icon } from './Icon';

export function Accordion({ items, columns = 1 }: { items: FaqItem[]; columns?: 1 | 2 }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <div className={`accordion accordion--cols-${columns}`}>
      {items.map((item, index) => {
        const open = openIndex === index;
        return (
          <div key={item.question} className={`accordion__item ${open ? 'is-open' : ''}`}>
            <h3>
              <button
                type="button"
                className="accordion__trigger"
                aria-expanded={open}
                onClick={() => setOpenIndex(open ? null : index)}
              >
                <span>{item.question}</span>
                <Icon name="chevronDown" className="accordion__chevron" />
              </button>
            </h3>
            {open && <p className="accordion__panel">{item.answer}</p>}
          </div>
        );
      })}
    </div>
  );
}
