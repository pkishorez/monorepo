---
'@kestack/auth-toolkit': patch
---

**Minor**

- `DeviceSignIn`, provided by `device()` and the Sign-in fake, gives a program the sign-in its Device keeps, token included, and tells when another program on the Device changes it.
- The Sign-in fake's `SignInElsewhere` control signs someone in without the app asking, as a terminal does.
