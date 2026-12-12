# Pages

Every page also depends on: views/layouts/boilerplate.ejs → views/includes/navbar.ejs (→ logo.ejs, avatar.ejs), views/includes/flash.ejs, views/includes/footer.ejs (→ logo.ejs); src/styles/input.css; public/js/app.js.

## /listings (Explore)
Entry: views/listings/index.ejs
Dependencies:
- views/includes/categories.ejs
- controllers/listings.js (index: SORTS, filters, aggregate avgRating/reviewCount)

## /listings/:id (Listing detail)
Entry: views/listings/show.ejs
Dependencies:
- views/includes/avatar.ejs
- controllers/listings.js (showListing: avgRating, distribution)

## /profile (Account settings)
Entry: views/users/profile.ejs
Dependencies:
- views/includes/avatar.ejs
- views/includes/password-field.ejs

## /listings/new and /listings/:id/edit
Entry: views/listings/new.ejs, views/listings/edit.ejs
Dependencies:
- views/listings/_form.ejs
  - views/includes/categories.ejs (picker mode)

## /login, /signup, /forgot-password, /reset-password/:token
Entry: views/users/login.ejs | signup.ejs | forgot.ejs | forgot-sent.ejs | reset.ejs
Dependencies:
- views/includes/auth-header.ejs → views/includes/logo.ejs
- views/includes/auth-footer.ejs
- views/includes/password-field.ejs

## /privacy, /terms
Entry: views/pages/legal.ejs
