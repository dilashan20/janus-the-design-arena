
/* ==========================================
   JANUS — THE DESIGN ARENA
   FRONTEND APPLICATION SYSTEM
   GOOGLE APPS SCRIPT CONNECTION
   ========================================== */

// IMPORTANT:
// Replace this URL after deploying the Apps Script Web App.
const JANUS_WEB_APP_URL = "PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf"
];


/* ==========================================
   STEP 01 — PRELOADER
   ========================================== */

const preloader = document.getElementById("preloader");

window.addEventListener("load", () => {
  setTimeout(() => {
    preloader?.classList.add("done");
  }, 450);
});


/* ==========================================
   STEP 02 — MOBILE NAVIGATION
   ========================================== */

const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

menuToggle?.addEventListener("click", () => {
  const open = mainNav.classList.toggle("open");

  menuToggle.setAttribute("aria-expanded", String(open));
});

mainNav?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle?.setAttribute("aria-expanded", "false");
  });
});


/* ==========================================
   STEP 03 — FILE VALIDATION
   ========================================== */

const entryForm = document.getElementById("entryForm");
const fileInput = document.getElementById("designFile");
const fileName = document.getElementById("fileName");
const feedback = document.getElementById("formFeedback");

fileInput?.addEventListener("change", () => {

  const file = fileInput.files?.[0];

  if (!file) {
    fileName.textContent = "NO FILE SELECTED";
    return;
  }

  if (
    !ALLOWED_TYPES.includes(file.type) ||
    file.size > MAX_FILE_SIZE
  ) {

    fileInput.value = "";

    fileName.textContent =
      "INVALID FILE — USE JPG, PNG, WEBP OR PDF UNDER 5 MB";

    return;
  }

  fileName.textContent = file.name;

});


/* ==========================================
   STEP 04 — FILE TO BASE64
   ========================================== */

function convertFileToBase64(file) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      const result = String(reader.result);

      const base64 = result.split(",")[1];

      if (!base64) {
        reject(new Error("Could not read the design file."));
        return;
      }

      resolve(base64);

    };

    reader.onerror = () => {
      reject(new Error("File reading failed."));
    };

    reader.readAsDataURL(file);

  });

}


/* ==========================================
   STEP 05 — HIDDEN GOOGLE APPS SCRIPT FRAME
   ========================================== */

const janusFrame = document.createElement("iframe");

janusFrame.name = "janusSubmissionFrame";
janusFrame.id = "janusSubmissionFrame";
janusFrame.style.display = "none";

document.body.appendChild(janusFrame);


/* ==========================================
   STEP 06 — HIDDEN SUBMISSION FORM
   ========================================== */

const transportForm = document.createElement("form");

transportForm.method = "POST";
transportForm.action = JANUS_WEB_APP_URL;
transportForm.target = janusFrame.name;
transportForm.style.display = "none";

const payloadInput = document.createElement("input");

payloadInput.type = "hidden";
payloadInput.name = "payload";

transportForm.appendChild(payloadInput);

document.body.appendChild(transportForm);


/* ==========================================
   STEP 07 — BACKEND RESPONSE HANDLER
   ========================================== */

let submissionPending = false;
let submissionTimeout = null;

window.addEventListener("message", event => {

  if (event.source !== janusFrame.contentWindow) {
    return;
  }

  if (!event.data || event.data.type !== "JANUS_RESPONSE") {
    return;
  }

  clearTimeout(submissionTimeout);

  const result = event.data.data;

  submissionPending = false;

  const submitButton = entryForm?.querySelector(
    'button[type="submit"], button:not([type])'
  );

  if (submitButton) {
    submitButton.disabled = false;
    submitButton.textContent = "SUBMIT APPLICATION";
  }

  if (result?.success) {

    feedback.textContent =
      "APPLICATION SUBMITTED SUCCESSFULLY! YOUR REGISTRATION ID: " +
      result.registrationId;

    entryForm.reset();

    if (fileName) {
      fileName.textContent = "NO FILE SELECTED";
    }

  } else {

    feedback.textContent =
      "SUBMISSION FAILED: " +
      (result?.message || "Please try again.");

  }

  feedback?.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });

});


/* ==========================================
   STEP 08 — APPLICATION SUBMISSION
   ========================================== */

entryForm?.addEventListener("submit", async event => {

  event.preventDefault();

  if (!entryForm.reportValidity()) {
    return;
  }

  if (submissionPending) {
    return;
  }

  if (
    !JANUS_WEB_APP_URL.startsWith("https://script.google.com/")
  ) {

    feedback.textContent =
      "BACKEND URL NOT CONFIGURED. Please add your Google Apps Script Web App URL first.";

    return;
  }

  const file = fileInput?.files?.[0];

  if (!file) {

    feedback.textContent = "Please upload your design file.";
    return;

  }

  if (
    !ALLOWED_TYPES.includes(file.type) ||
    file.size > MAX_FILE_SIZE
  ) {

    feedback.textContent =
      "Invalid file. Use JPG, PNG, WEBP or PDF under 5 MB.";

    return;

  }

  const submitButton = entryForm.querySelector(
    'button[type="submit"], button:not([type])'
  );

  submissionPending = true;

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "SUBMITTING...";
  }

  feedback.textContent =
    "Preparing your application. Please wait...";

  try {

    const formData = new FormData(entryForm);

    const payload = {

      fullName: formData.get("fullName") || "",

      email: formData.get("email") || "",

      country: formData.get("country") || "",

      ageRange: formData.get("ageRange") || "",

      designerName: formData.get("designerName") || "",

      portfolioLink: formData.get("portfolioLink") || "",

      socialMediaLink: formData.get("socialMediaLink") || "",

      category: formData.get("category") || "",

      designTitle: formData.get("designTitle") || "",

      description: formData.get("description") || "",

      fileName: file.name,

      mimeType: file.type,

      fileData: await convertFileToBase64(file),

      website: ""

    };

    payloadInput.value = JSON.stringify(payload);

    feedback.textContent =
      "Sending your application to JANUS...";

    submissionTimeout = setTimeout(() => {

      submissionPending = false;

      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "SUBMIT APPLICATION";
      }

      feedback.textContent =
        "No response received yet. Please check your connection and try again. If you are unsure whether the application was received, contact JANUS before resubmitting.";

    }, 60000);

    transportForm.submit();

  } catch (error) {

    submissionPending = false;

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "SUBMIT APPLICATION";
    }

    feedback.textContent =
      "ERROR: " + error.message;

  }

});
