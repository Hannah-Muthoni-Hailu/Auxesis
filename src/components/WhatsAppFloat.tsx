import { whatsappLink } from '@/config/site'
import { useT } from '@/i18n'
import { site } from '@/config/site'

// A WhatsApp button that stays in the bottom-right corner of every page.
export default function WhatsAppFloat() {
  const t = useT()
  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('WhatsApp us on {phone}', { phone: site.phone })}
      className="fixed bottom-4 right-4 z-40 rounded-full border-2 border-[#25d366] bg-[#25d366] px-5 py-3 font-semibold text-[#08381b] shadow-lg transition-colors duration-200 hover:border-[#08381b] hover:bg-[#08381b] hover:text-[#25d366] focus-visible:border-[#08381b] focus-visible:bg-[#08381b] focus-visible:text-[#25d366]"
    >
      {t('WhatsApp us')}
    </a>
  )
}
