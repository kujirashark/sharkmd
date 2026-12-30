import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DonationCodes } from './DonationCodes';
import i18n from '../i18n';

describe('关于窗口的捐赠码', () => {
  it('没有收款码时隐藏整个捐赠区', () => {
    const { container } = render(<DonationCodes codes={{}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('只有通用收款码时不显示其他渠道', () => {
    render(<DonationCodes codes={{ donate: '/assets/donate.png' }} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: i18n.t('menu.help.donation.donate') })).toHaveAttribute(
      'src',
      '/assets/donate.png',
    );
  });

  it('微信和支付宝收款码与各自的渠道名称对应', () => {
    render(
      <DonationCodes codes={{ alipay: '/assets/alipay.jpg', wechat: '/assets/wechat.png' }} />,
    );
    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(screen.getByRole('img', { name: i18n.t('menu.help.donation.wechat') })).toHaveAttribute(
      'src',
      '/assets/wechat.png',
    );
    expect(screen.getByRole('img', { name: i18n.t('menu.help.donation.alipay') })).toHaveAttribute(
      'src',
      '/assets/alipay.jpg',
    );
  });
});
