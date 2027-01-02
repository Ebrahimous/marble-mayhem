/** AccountScreen.js: the optional account that keeps a player's progress (src/account.js). */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { INK, NOTE, PAPER, WARN, BODY } from '../look';
import * as account from '../account';
import { useBackButton } from '../backButton';
import { isAppleApp } from '../install';
import { Button, Page, Segments, click, words } from '../components/ui';

const SHORTEST = 8; // characters in a new password
const hasGoogle = !isAppleApp(window);

const Field = ({ label, ...rest }) => (
  <View style={{ gap: 5 }}>
    <Text style={words.strong}>{label}</Text>
    <TextInput style={styles.input} accessibilityLabel={label} placeholderTextColor={NOTE} autoCapitalize="none" autoCorrect={false} {...rest} />
  </View>
);
const EmailField = props => <Field label="Email" inputMode="email" autoComplete="email" maxLength={254} {...props} />;

/** A real form, so that the browser offers to remember the password. */
const Form = ({ onSend, children }) => (
  <form onSubmit={(e) => { e.preventDefault(); onSend(); }} style={{ display: 'flex', flexDirection: 'column', gap: 14, margin: '18px 0 0' }}>
    {children}
  </form>
);

const Link = ({ label, onPress }) => (
  <TouchableOpacity style={styles.link} onPress={click(onPress)} accessibilityRole="button">
    <Text style={[words.strong, { textDecorationLine: 'underline' }]}>{label}</Text>
  </TouchableOpacity>
);

/**
 * Runs one job at a time and keeps what to tell about it: { text, bad }.
 * busy is 'google' while Google's window is open. It takes a while until the browser tells that the
 * player closed it, so that one does not hold up anything: a new job takes its place, and drop()
 * forgets it.
 */
function useJob() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const running = useRef(false);
  const turn = useRef(0);
  const run = async (job, kind = true) => {
    if (running.current === true) return;
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    const goOn = (next) => { running.current = next; setBusy(next); };
    goOn(kind);
    setNote(null);
    let told;
    try { told = { text: await job({ current, lock: () => goOn(true) }) }; } catch (e) { told = { text: account.errorWords(e), bad: true }; }
    if (!current()) return;
    setNote(told);
    goOn(false);
  };
  const drop = () => {
    if (running.current === true) return;
    turn.current += 1;
    running.current = false;
    setBusy(false);
  };
  return { busy, note, setNote, run, drop };
}
const Note = ({ note }) => (
  <Text style={[words.body, note?.bad && { color: WARN }]} aria-live="polite">{note?.text ?? ''}</Text>
);

/** Google asks that its sign keeps its colours. */
const GoogleSign = () => (
  <svg width={20} height={20} viewBox="0 0 48 48" aria-hidden="true" style={{ display: 'block' }}>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function Guest({ job, view, setView }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isNew = view === 'create';
  useEffect(() => { if (hasGoogle) account.prepareGoogle(); }, []);
  const say = (text) => job.setNote({ text, bad: true });

  const send = () => {
    if (!email.trim()) { say('Please type your email.'); return; }
    if (view === 'reset') {
      job.run(async () => {
        await account.sendReset(email);
        return `If there is an account for ${email.trim()}, an email is on its way. Look in your spam folder too.`;
      });
      return;
    }
    if (!password) { say('Please type your password.'); return; }
    if (isNew && password.length < SHORTEST) { say(`Please choose a password of at least ${SHORTEST} characters.`); return; }
    job.run(async () => { await (isNew ? account.signUp : account.signIn)(email, password); });
  };

  if (view === 'reset') {
    return (
      <Form onSend={send}>
        <Text style={words.body}>Type the email of your account. We send you a link to choose a new password.</Text>
        <EmailField value={email} onChangeText={setEmail} onSubmitEditing={send} />
        <Note note={job.note} />
        <Button label={job.busy === true ? 'Sending…' : 'Send the link'} wide style={styles.middle} onPress={send} />
        <Link label="Back to sign in" onPress={() => setView('in')} />
      </Form>
    );
  }
  return (
    <>
      <Text style={[words.body, { marginTop: 10, marginBottom: 16 }]}>
        Your progress is only on this device. With an account it is kept safe, and you can go on with it on another one. You can always play without.
      </Text>
      {hasGoogle && (
        <>
          <Button
            label={job.busy === 'google' ? 'Waiting for Google…' : 'Continue with Google'} icon={<GoogleSign />} wide outline style={styles.middle}
            onPress={() => job.run(async () => (await account.signInWithGoogle()
              ? 'Your new account is ready. Did you already have one with another email? Then sign out, and sign in with that one.' : ''), 'google')}
          />
          <Text style={[words.note, { textAlign: 'center', marginVertical: 12 }]}>or with your email</Text>
        </>
      )}
      <Segments label="Account" options={[['create', 'New account'], ['in', 'Sign in']]} value={view} onPick={setView} />
      <Form onSend={send} key={view}>
        <EmailField value={email} onChangeText={setEmail} onSubmitEditing={send} />
        <Field
          label={isNew ? `Password, at least ${SHORTEST} characters` : 'Password'} secureTextEntry maxLength={200}
          autoComplete={isNew ? 'new-password' : 'current-password'} value={password} onChangeText={setPassword} onSubmitEditing={send}
        />
        <Note note={job.note} />
        <Button label={job.busy === true ? 'One moment…' : isNew ? 'Create account' : 'Sign in'} wide style={styles.middle} onPress={send} />
        {!hasGoogle && (
          <Text style={words.body}>Do you use Google in the browser? It does not work in this app. Choose a password for the same email instead: it opens the same account.</Text>
        )}
        {(!isNew || !hasGoogle) && <Link label={hasGoogle ? 'Forgot password?' : 'Choose a password'} onPress={() => setView('reset')} />}
      </Form>
      <Text style={[words.note, { marginTop: 18 }]}>
        We keep your email, your progress in this game and your name for the leaderboard, with Google Firebase, and use them for nothing else. Google also gives us the name and picture of your Google account; the game does not use them. You can delete all of it here at any time. Children: please ask a parent first.
      </Text>
    </>
  );
}

const BACKUP = {
  busy: 'Saving to your account…',
  done: 'Your progress is saved in your account.',
  waiting: 'Not saved in your account yet. It is safe on this device, and we keep trying.',
};

function Member({ user, backup, job, view, setView }) {
  const [password, setPassword] = useState('');
  useEffect(() => { // confirmed meanwhile, in the mail app?
    const look = () => { if (!document.hidden) account.refresh(); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  useEffect(() => { if (hasGoogle) account.prepareGoogle(); }, []);

  if (view === 'delete') {
    const send = () => {
      if (user.hasPassword && !password) { job.setNote({ text: 'Please type your password.', bad: true }); return; }
      job.run(async ({ current, lock }) => {
        if (!user.hasPassword) {
          await account.askGoogleAgain();
          if (!current()) return ''; // they kept it after all
          lock();
        }
        await account.deleteAccount(user.hasPassword ? password : undefined);
        setView('create');
        return 'Your account is deleted. Your progress is still on this device.';
      }, user.hasPassword ? true : 'google');
    };
    return (
      <Form onSend={send}>
        <Text style={words.body}>This deletes your account and the progress saved in it. It cannot be undone. The progress on this device stays, and so do your names on the leaderboard.</Text>
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        {user.hasPassword
          ? <Field label="Your password" secureTextEntry autoComplete="current-password" value={password} onChangeText={setPassword} onSubmitEditing={send} />
          : <Text style={words.body}>Google asks you to sign in once more first.</Text>}
        <Note note={job.note} />
        <Button label="Keep my account" wide style={styles.middle} onPress={() => setView('in')} />
        <Button label={job.busy === 'google' ? 'Waiting for Google…' : job.busy ? 'Deleting…' : 'Delete'} wide outline style={styles.middle} accessibilityLabel="Delete my account" onPress={send} />
      </Form>
    );
  }
  return (
    <View style={{ gap: 14, marginTop: 10 }}>
      <View>
        <Text style={words.note}>Signed in as</Text>
        <Text style={[words.strong, { overflowWrap: 'anywhere' }]}>{user.email}</Text>
        {user.hasGoogle && user.hasPassword && <Text style={words.note}>Google opens this account too.</Text>}
      </View>
      <Text style={words.body} aria-live="polite">{BACKUP[backup]}</Text>
      {backup === 'waiting' && <Link label="Try now" onPress={account.tryAgain} />}
      {!user.confirmed && (
        <View style={styles.box}>
          <Text style={words.strong}>Please confirm your email</Text>
          <Text style={words.body}>We sent a link to this address. If it has a mistake in it, you cannot choose a new password later.</Text>
          <Link label="Send it again" onPress={() => job.run(async () => { await account.sendConfirmation(); return 'Sent. Look in your spam folder too.'; })} />
        </View>
      )}
      <Note note={job.note} />
      {hasGoogle && !user.hasGoogle && (
        <Button
          label={job.busy === 'google' ? 'Waiting for Google…' : 'Connect Google'} icon={<GoogleSign />} wide outline style={styles.middle}
          onPress={() => job.run(async () => { await account.connectGoogle(); return 'Connected. From now on you can sign in with Google, also if it has another email.'; }, 'google')}
        />
      )}
      <Button
        label={job.busy === true ? 'One moment…' : 'Sign out'} wide outline style={styles.middle}
        onPress={() => job.run(async () => {
          const safe = await account.signOut();
          setView('in');
          return safe ? 'You are signed out. Your progress is in your account: sign in to get it back.'
            : 'You are signed out. Your newest progress could not be sent. It waits on this device until you sign in here again.';
        })}
      />
      <Link label="Delete my account" onPress={() => setView('delete')} />
    </View>
  );
}

export default function AccountScreen({ navigation }) {
  const { user, backup } = account.useAccount();
  const job = useJob();
  const [view, set] = useState('create'); // or 'in', 'reset', 'delete'
  const setView = (to) => { job.drop(); job.setNote(null); set(to); };
  useEffect(() => job.drop, []);
  const back = () => (view === 'reset' || view === 'delete' ? setView('in') : navigation.goBack());
  useBackButton(back);
  const title = user ? (view === 'delete' ? 'Delete account?' : 'Your account') : view === 'reset' ? 'New password' : 'Keep my progress';
  return (
    <Page title={title} onBack={back}>
      {user === undefined ? null
        : user ? <Member user={user} backup={backup} job={job} view={view} setView={setView} />
          : <Guest job={job} view={view === 'delete' ? 'create' : view} setView={setView} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  input: {
    width: '100%', height: 48, borderRadius: 24, borderWidth: 2, borderColor: INK, backgroundColor: PAPER, paddingHorizontal: 18,
    fontFamily: BODY, fontSize: 17, color: INK,
  },
  link: { minHeight: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  middle: { alignSelf: 'center' },
  box: { borderWidth: 2, borderColor: INK, borderRadius: 16, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#FFFCF7' },
});
