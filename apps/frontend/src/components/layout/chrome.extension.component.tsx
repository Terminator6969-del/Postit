// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { useVariables } from '@postitza/react/helpers/variable.context';
export const ChromeExtensionComponent = () => {
  const { billingEnabled } = useVariables();
  if (!billingEnabled) {
    return null;
  }
  return (
    <a
      href="https://chromewebstore.google.com/detail/postiz/cidhffagahknaeodkplfbcpfeielnkjl"
      target="_blank"
      rel="noopener noreferrer"
      title="Postit Chrome extension"
      aria-label="Open the Postit Chrome extension in the Chrome Web Store"
      className="hover:text-newTextColor"
    >
      <img
        src="/chrome-extension-icon.webp"
        alt=""
        width={22}
        height={22}
        className="h-[22px] w-[22px] rounded-[5px] object-cover"
      />
    </a>
  );
};
