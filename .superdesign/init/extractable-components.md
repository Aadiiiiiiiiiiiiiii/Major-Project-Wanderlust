# Extractable components

#### Layout Components

## NavBar
- Source: `views/includes/navbar.ejs`
- Category: layout
- Description: Sticky white top bar with logo, Explore / Host a place links, search input and account menu
- Extractable props: activeItem (string, default: "explore"), loggedIn (boolean, default: true)
- Hardcoded: logo mark, link labels, Lucide icons (search, chevron-down, menu), all CSS

## Footer
- Source: `views/includes/footer.ejs`
- Category: layout
- Description: Four-column footer with brand blurb and Guests / Hosts / Company link columns plus copyright row
- Extractable props: none
- Hardcoded: all labels and links

#### Basic Components

## Logo
- Source: `views/includes/logo.ejs`
- Category: basic
- Description: Teal rounded-square compass mark + "Wanderlust" wordmark
- Extractable props: none

## Avatar
- Source: `views/includes/avatar.ejs`
- Category: basic
- Description: Circular photo or initials
- Extractable props: initials (string, default: "TE")

## CategoryChips
- Source: `views/includes/categories.ejs` (mode nav)
- Category: basic
- Description: Horizontal scrolling pill chips with Lucide icons; active chip filled ink
- Extractable props: activeItem (string, default: "all")
