#import <Cocoa/Cocoa.h>
#import <Security/Security.h>

static NSString *identifier = @"local.meetnote.community";
static BOOL zh;
#define T(c,e) (zh ? @c : @e)

static NSAlert *alert(NSString *title, NSString *body) {
    NSAlert *a = [NSAlert new];
    a.messageText = title;
    a.informativeText = body;
    return a;
}
static BOOL running(void) {
    if (![NSRunningApplication runningApplicationsWithBundleIdentifier:identifier].count) return NO;
    [alert(T("请先退出 MeetNote Community","Quit MeetNote Community first"),
           T("请保存会议，按 ⌘Q 退出，再打开卸载器。","Save your meeting, quit with ⌘Q and reopen the uninstaller.")) runModal];
    return YES;
}
static NSArray *dataPaths(BOOL recordings) {
    NSMutableArray *paths = [@[@"Library/Application Support/local.meetnote.community",
      @"Library/WebKit/local.meetnote.community", @"Library/Caches/local.meetnote.community",
      @"Library/Preferences/local.meetnote.community.plist"] mutableCopy];
    if (recordings) [paths addObject:@"Movies/meetnote-community-recordings"];
    return paths;
}
int main(int argc, const char *argv[]) {
 @autoreleasepool {
    if (argc > 1 && !strcmp(argv[1],"--self-test"))
        return dataPaths(NO).count == 4 && dataPaths(YES).count == 5 &&
            ![dataPaths(NO) containsObject:@"Movies/meetnote-community-recordings"] ? 0 : 1;
    zh = [NSLocale.preferredLanguages.firstObject hasPrefix:@"zh"];
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
    [NSApp activateIgnoringOtherApps:YES];
    if (running()) return 0;
    NSFileManager *fm = NSFileManager.defaultManager;
    NSMutableArray *apps = [NSMutableArray array];
    for (NSString *p in @[@"/Applications/MeetNote Community.app", @"~/Applications/MeetNote Community.app"]) {
        NSString *path = p.stringByExpandingTildeInPath;
        if ([[NSBundle bundleWithPath:path].bundleIdentifier isEqualToString:identifier])
            [apps addObject:path];
    }
    NSString *title = apps.count ? T("卸载 MeetNote Community","Uninstall MeetNote Community") :
        T("清理 MeetNote Community 残留数据","Remove leftover MeetNote Community data");
    NSString *body = T("将本机会议历史、模型、偏好和缓存移到废纸篓，删除钥匙串中的飞书授权和应用密钥。自选录音目录与云端内容保留。",
        "Move local history, models, settings and cache to Trash and delete Feishu tokens and app credentials from Keychain. Custom recording folders and cloud data are kept.");
    if (apps.count) body = [body stringByAppendingFormat:@"\n\n%@",[apps componentsJoinedByString:@"\n"]];
    NSAlert *a = alert(title,body);
    NSButton *recordings = [NSButton checkboxWithTitle:T("同时移走默认录音目录及全部内容","Also trash all default recordings and exports") target:nil action:nil];
    recordings.state = NSControlStateValueOff;
    [recordings sizeToFit];
    a.accessoryView = recordings;
    [a addButtonWithTitle:T("取消","Cancel")];
    [a addButtonWithTitle:T("继续…","Continue…")];
    if (a.runModal != NSAlertSecondButtonReturn) return 0;
    BOOL include = recordings.state == NSControlStateValueOn;
    NSAlert *confirm = alert(title, include ?
        T("确认清理并移走整个 ~/Movies/meetnote-community-recordings 目录？请先备份重要文件。","Also trash the entire ~/Movies/meetnote-community-recordings folder? Back up important files first.") :
        T("确认执行清理？保留录音目录，飞书凭证将永久删除。","Proceed? Recording folders are kept. Feishu credentials will be permanently deleted."));
    confirm.alertStyle = NSAlertStyleWarning;
    [confirm addButtonWithTitle:T("取消","Cancel")];
    [confirm addButtonWithTitle:T("确认清理","Confirm removal")];
    if (confirm.runModal != NSAlertSecondButtonReturn || running()) return 0;
    NSMutableArray *errors = [NSMutableArray array];
    for (NSString *account in @[@"oauth", @"application"]) {
        NSDictionary *query = @{(__bridge id)kSecClass:(__bridge id)kSecClassGenericPassword,
          (__bridge id)kSecAttrService:@"local.meetnote.community.feishu",(__bridge id)kSecAttrAccount:account};
        OSStatus status = SecItemDelete((__bridge CFDictionaryRef)query);
        if (status != errSecSuccess && status != errSecItemNotFound)
            [errors addObject:[NSString stringWithFormat:@"Keychain %@ (%d)",account,(int)status]];
    }
    NSMutableArray *targets = [NSMutableArray array];
    for (NSString *item in dataPaths(include))
        [targets addObject:[NSHomeDirectory() stringByAppendingPathComponent:item]];
    [targets addObjectsFromArray:apps];
    for (NSString *path in targets) {
        if (![fm fileExistsAtPath:path]) continue;
        NSError *error = nil;
        if (![fm trashItemAtURL:[NSURL fileURLWithPath:path] resultingItemURL:nil error:&error])
            [errors addObject:[NSString stringWithFormat:@"%@ — %@",path,error.localizedDescription]];
    }
    [[NSUserDefaults standardUserDefaults] removePersistentDomainForName:identifier];
    [alert(errors.count ? T("以下项目未清理","Could not remove these items") : T("清理完成","Cleanup complete"),
        errors.count ? [errors componentsJoinedByString:@"\n"] : T("请检查废纸篓后再决定是否清空。","Review Trash before emptying it.")) runModal];
    return errors.count ? 1 : 0;
 }
}
