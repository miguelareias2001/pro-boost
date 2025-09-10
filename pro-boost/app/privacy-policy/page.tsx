import { NextPage } from "next";

const PrivacyPolicyPage: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-4">Privacy Policy</h1>
      <p className="mb-4">
        This is a placeholder for your privacy policy. You should replace this
        text with your own privacy policy.
      </p>
      <h2 className="text-2xl font-bold mb-2">Information We Collect</h2>
      <p className="mb-4">
        We collect information that you provide to us directly, such as when you
        create an account, and information that is automatically collected, such
        as your IP address.
      </p>
      <h2 className="text-2xl font-bold mb-2">How We Use Your Information</h2>
      <p className="mb-4">
        We use the information we collect to provide, maintain, and improve our
        services, and to protect ourselves and our users.
      </p>
      <h2 className="text-2xl font-bold mb-2">Sharing Your Information</h2>
      <p className="mb-4">
        We do not share your personal information with third parties except as
        described in this privacy policy.
      </p>
    </div>
  );
};

export default PrivacyPolicyPage;
