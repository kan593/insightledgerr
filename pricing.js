const billingToggles = document.querySelectorAll(".billing-toggle");
const billingButtons = document.querySelectorAll(".billing-toggle button");
const prices = document.querySelectorAll(".price");

function setBilling(billing) {
  billingButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.billing === billing);
  });

  billingToggles.forEach((toggle) => {
    toggle.classList.toggle("is-yearly", billing === "yearly");
  });

  prices.forEach((price) => {
    price.querySelector("strong").textContent = price.dataset[billing];
    price.querySelector("small").textContent = billing === "yearly" ? "/ Month, billed yearly" : "/ Month";
  });
}

billingButtons.forEach((button) => {
  button.addEventListener("click", () => setBilling(button.dataset.billing));
});
