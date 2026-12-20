# Adds the share extension to an app's Xcode project, once: Apple lets a
# share extension live only in a target of its own, which no package can
# add. Its code stays in this plugin's ios/Extension. Both targets get the
# App Group the link is saved in. Run again, it changes nothing.
#
#   ruby scripts/add-share-extension.rb <App.xcodeproj> <ExtensionName> <app group> <url scheme>
require 'xcodeproj'
require 'pathname'

project_path, name, group_id, scheme = ARGV
abort 'Usage: add-share-extension.rb <App.xcodeproj> <Name> <group.id> <scheme>' if [project_path, name, group_id, scheme].any?(&:nil?)
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |target| target.name == 'App' } or abort 'No App target.'

if project.targets.any? { |target| target.name == name }
  puts "#{name} is already in #{project_path}."
  exit
end

project_dir = Pathname(File.expand_path(File.dirname(project_path)))
ios_dir = Pathname(File.expand_path('../ios', __dir__))
from_project = ios_dir.relative_path_from(project_dir).to_s
app_dir = project_dir.join('App')

def entitlements(path, group_id)
  File.write(path, <<~PLIST)
    <?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
    <plist version="1.0">
    <dict>
    	<key>com.apple.security.application-groups</key>
    	<array>
    		<string>#{group_id}</string>
    	</array>
    </dict>
    </plist>
  PLIST
end

entitlements(app_dir.join('App.entitlements'), group_id) unless File.exist?(app_dir.join('App.entitlements'))
entitlements(app_dir.join("#{name}.entitlements"), group_id)

app_settings = app.build_configurations.first.build_settings
app_plist = app_dir.join('Info.plist')
shown_name = app_settings['INFOPLIST_KEY_CFBundleDisplayName'] ||
             (File.exist?(app_plist) && File.read(app_plist)[%r{<key>CFBundleDisplayName</key>\s*<string>([^<$]+)</string>}, 1]) ||
             name
app.build_configurations.each do |config|
  config.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'App/App.entitlements'
  config.build_settings['SHARE_TARGET_APP_GROUP'] = group_id
end

extension = project.new_target(:app_extension, name, :ios, '16.0', nil, :swift)
extension.build_configurations.each do |config|
  config.build_settings.merge!(
    'PRODUCT_NAME' => name,
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{app_settings['PRODUCT_BUNDLE_IDENTIFIER']}.#{name}",
    'INFOPLIST_FILE' => "#{from_project}/Extension/Info.plist",
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'INFOPLIST_KEY_CFBundleDisplayName' => shown_name,
    'CODE_SIGN_ENTITLEMENTS' => "App/#{name}.entitlements",
    'SHARE_TARGET_APP_GROUP' => group_id,
    'SHARE_TARGET_SCHEME' => scheme,
    'MARKETING_VERSION' => app_settings['MARKETING_VERSION'],
    'CURRENT_PROJECT_VERSION' => app_settings['CURRENT_PROJECT_VERSION'],
    'DEVELOPMENT_TEAM' => app_settings['DEVELOPMENT_TEAM'],
    'CODE_SIGN_STYLE' => 'Automatic',
    'SWIFT_VERSION' => '5.0',
    'TARGETED_DEVICE_FAMILY' => '1,2',
    'IPHONEOS_DEPLOYMENT_TARGET' => '16.0',
    'SKIP_INSTALL' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'],
  )
end

group = project.main_group.new_group(name, from_project)
source = group.new_file('Extension/ShareViewController.swift')
group.new_file('Extension/Info.plist')
extension.add_file_references([source])
extension.add_system_frameworks(%w[UIKit UniformTypeIdentifiers])

embed = app.copy_files_build_phases.find { |phase| phase.name == 'Embed Foundation Extensions' } ||
        app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
embed.add_file_reference(extension.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeaderMirrorOnCopy'] }
app.add_dependency(extension)

project.save
puts "Added #{name} to #{project_path}."
