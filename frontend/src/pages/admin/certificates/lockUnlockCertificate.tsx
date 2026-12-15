// Admin > Certificates > Lock (PATCH /api/admin/certificates/:id/lock)
// The backend only locks; a locked certificate can be revoked but not unlocked.
import CertificateRegister from "../../../components/admin/certificates/CertificateRegister";

export default function LockUnlockCertificate() {
  return <CertificateRegister mode="lock" />;
}
