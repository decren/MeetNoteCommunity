#import <AVFoundation/AVFoundation.h>

int mn_mic_status(void) {
    return (int)[AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
}

// Called only on a worker thread after an explicit click.
int mn_mic_request(void) {
    int status = mn_mic_status();
    if (status != AVAuthorizationStatusNotDetermined) return status;
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL granted) {
        dispatch_semaphore_signal(done);
    }];
    dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 90 * NSEC_PER_SEC));
    return mn_mic_status();
}
