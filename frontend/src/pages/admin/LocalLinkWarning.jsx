// oramara/frontend/src/pages/admin/LocalLinkWarning.jsx
// A report or invite link made on a computer running the backend locally points at localhost.
// It only opens on that computer, so it must never go out to a club. This flags it in the admin.

export const isLocalLink = (url) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url || '');

export default function LocalLinkWarning({ url }) {
  if (!isLocalLink(url)) return null;
  return (
    <p className="error small">
      This link points at your own computer (localhost), so the club cannot open it. Do not send this email. Make the link from the
      live admin at oramara.vercel.app/admin instead.
    </p>
  );
}
