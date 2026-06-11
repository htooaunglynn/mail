document.addEventListener("DOMContentLoaded", function () {
  // Use buttons to toggle between views
  document
    .querySelector("#inbox")
    .addEventListener("click", () => load_mailbox("inbox"));
  document
    .querySelector("#sent")
    .addEventListener("click", () => load_mailbox("sent"));
  document
    .querySelector("#archived")
    .addEventListener("click", () => load_mailbox("archive"));
  document.querySelector("#compose").addEventListener("click", compose_email);

  // Handle compose form submission
  document
    .querySelector("#compose-form")
    .addEventListener("submit", send_email);

  // By default, load the inbox
  load_mailbox("inbox");
});

function show_view(view_id) {
  // Hide all views, then show the requested one
  ["emails-view", "compose-view", "email-view"].forEach((id) => {
    document.querySelector(`#${id}`).style.display = "none";
  });
  document.querySelector(`#${view_id}`).style.display = "block";
}

function compose_email(prefill = {}) {
  show_view("compose-view");

  // Clear or pre-fill composition fields
  document.querySelector("#compose-recipients").value =
    prefill.recipients || "";
  document.querySelector("#compose-subject").value = prefill.subject || "";
  document.querySelector("#compose-body").value = prefill.body || "";
}

function send_email(event) {
  event.preventDefault();

  const recipients = document.querySelector("#compose-recipients").value;
  const subject = document.querySelector("#compose-subject").value;
  const body = document.querySelector("#compose-body").value;

  fetch("/emails", {
    method: "POST",
    body: JSON.stringify({ recipients, subject, body }),
  })
    .then((response) => response.json())
    .then((result) => {
      if (result.error) {
        // Surface any API errors to the user
        const errorEl = document.querySelector("#compose-error");
        errorEl.textContent = result.error;
        errorEl.style.display = "block";
      } else {
        // On success, navigate to the Sent mailbox
        load_mailbox("sent");
      }
    });
}

function load_mailbox(mailbox) {
  show_view("emails-view");

  // Show the mailbox name
  const view = document.querySelector("#emails-view");
  view.innerHTML = `<h3>${mailbox.charAt(0).toUpperCase() + mailbox.slice(1)}</h3>`;

  fetch(`/emails/${mailbox}`)
    .then((response) => response.json())
    .then((emails) => {
      if (emails.error) {
        view.innerHTML += `<p class="text-danger">${emails.error}</p>`;
        return;
      }

      if (emails.length === 0) {
        view.innerHTML += `<p class="text-muted">No emails here.</p>`;
        return;
      }

      emails.forEach((email) => {
        const row = document.createElement("div");
        row.classList.add("email-row");
        if (email.read) {
          row.classList.add("email-read");
        } else {
          row.classList.add("email-unread");
        }

        row.innerHTML = `
          <span class="email-sender"><strong>${email.sender}</strong></span>
          <span class="email-subject">${email.subject}</span>
          <span class="email-timestamp text-muted">${email.timestamp}</span>
        `;

        row.addEventListener("click", () => view_email(email.id));
        view.append(row);
      });
    });
}

function view_email(email_id) {
  show_view("email-view");

  const view = document.querySelector("#email-view");
  view.innerHTML = '<p class="text-muted">Loading…</p>';

  // Mark as read
  fetch(`/emails/${email_id}`, {
    method: "PUT",
    body: JSON.stringify({ read: true }),
  });

  fetch(`/emails/${email_id}`)
    .then((response) => response.json())
    .then((email) => {
      if (email.error) {
        view.innerHTML = `<p class="text-danger">${email.error}</p>`;
        return;
      }

      // Build archive / unarchive button (not shown for sent mail)
      const archiveLabel = email.archived ? "Unarchive" : "Archive";
      const archiveBtnClass = email.archived
        ? "btn-warning"
        : "btn-outline-warning";

      view.innerHTML = `
        <div class="email-detail">
          <table class="email-meta">
            <tr><th>From</th>    <td>${email.sender}</td></tr>
            <tr><th>To</th>      <td>${email.recipients.join(", ")}</td></tr>
            <tr><th>Subject</th> <td>${email.subject}</td></tr>
            <tr><th>Date</th>    <td>${email.timestamp}</td></tr>
          </table>
          <div class="email-actions">
            <button id="reply-btn"   class="btn btn-sm btn-primary">Reply</button>
            <button id="archive-btn" class="btn btn-sm ${archiveBtnClass}">${archiveLabel}</button>
          </div>
          <hr>
          <pre class="email-body">${email.body}</pre>
        </div>
      `;

      // Reply
      document.querySelector("#reply-btn").addEventListener("click", () => {
        const subject = email.subject.startsWith("Re: ")
          ? email.subject
          : `Re: ${email.subject}`;
        const body = `\n\nOn ${email.timestamp} ${email.sender} wrote:\n${email.body}`;
        compose_email({ recipients: email.sender, subject, body });
      });

      // Archive / Unarchive
      document.querySelector("#archive-btn").addEventListener("click", () => {
        fetch(`/emails/${email.id}`, {
          method: "PUT",
          body: JSON.stringify({ archived: !email.archived }),
        }).then(() => load_mailbox("inbox"));
      });
    });
}
