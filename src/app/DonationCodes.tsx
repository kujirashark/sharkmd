import { useTranslation } from 'react-i18next';
import './DonationCodes.css';

const methods = ['wechat', 'alipay', 'donate'] as const;
type Codes = Partial<Record<(typeof methods)[number], string>>;

// 仅打包作者明确放入捐赠目录且按约定命名的图片，每种方式最多展示一张。
const images = import.meta.glob<string>(
  '../assets/donations/{wechat,alipay,donate}.{png,jpg,jpeg,webp}',
  {
    eager: true,
    import: 'default',
    query: '?url',
  },
);
const bundled: Codes = {};
for (const method of methods) {
  const path = Object.keys(images).find((name) => name.includes(`/${method}.`));
  if (path) bundled[method] = images[path];
}

export function DonationCodes({ codes = bundled }: { codes?: Codes }) {
  const { t } = useTranslation();
  const available = methods.filter((method) => codes[method]);
  if (!available.length) return null;
  return (
    <section className="donation-codes" aria-labelledby="donation-title">
      <h3 id="donation-title">{t('menu.help.donation.title')}</h3>
      <div className="donation-images">
        {available.map((method) => (
          <figure key={method}>
            <img src={codes[method]} alt={t(`menu.help.donation.${method}`)} />
            <figcaption>{t(`menu.help.donation.${method}`)}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
