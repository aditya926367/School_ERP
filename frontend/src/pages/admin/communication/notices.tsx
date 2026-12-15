// Admin > Communication > Notices & circulars (GET/POST/PATCH /api/admin/notices)
import CommunicationBoard from "../../../components/admin/CommunicationBoard";

export default function AdminNotices() {
  return (
    <CommunicationBoard
      kind="notices"
      breadcrumb="Communication / Notices"
      title="Notices & Circulars"
      description="Publish official notices and circulars with a reference number."
    />
  );
}
