# Security policy

Report a vulnerability privately through GitHub's security advisory flow for
this repository. Do not open a public issue containing a passphrase, pairing
token, live chain id, or unredacted payload.

The relay is designed to be blind to content: it stores AES-GCM ciphertext and
metadata (chain id, device id and name, timestamps, sizes, source IPs). It
never receives the passphrase, the derived key, or a signing seed.

The write secret is membership. A holder can append snapshots; a non-holder
can pull ciphertext but cannot push. Rotate by creating a new chain when a
member leaves.
